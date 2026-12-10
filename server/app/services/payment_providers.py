"""QR checkout and signed asynchronous notifications for the two merchants."""

import base64
import binascii
import json
import re
import secrets
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

import httpx
from cryptography.exceptions import InvalidSignature, InvalidTag
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from fastapi import HTTPException, Request, Response
from fastapi.responses import PlainTextResponse
from sqlalchemy.orm import Session

from app.config import settings
from app.models import Order
from app.services.payments import NotifyResult


class InvalidPaymentMessage(ValueError):
    pass


def _sign(private_key: rsa.RSAPrivateKey, message: bytes) -> str:
    return base64.b64encode(private_key.sign(message, padding.PKCS1v15(), hashes.SHA256())).decode()


def _verify(public_key: rsa.RSAPublicKey, message: bytes, signature: str) -> None:
    try:
        public_key.verify(base64.b64decode(signature, validate=True), message,
                          padding.PKCS1v15(), hashes.SHA256())
    except (InvalidSignature, binascii.Error) as exc:
        raise InvalidPaymentMessage("invalid signature") from exc


def _keys(private_path: str, public_path: str) -> tuple[rsa.RSAPrivateKey, rsa.RSAPublicKey]:
    try:
        private_key = serialization.load_pem_private_key(Path(private_path).read_bytes(), None)
        public_key = serialization.load_pem_public_key(Path(public_path).read_bytes())
        if not isinstance(private_key, rsa.RSAPrivateKey) or not isinstance(public_key, rsa.RSAPublicKey):
            raise ValueError("RSA keys required")
        if min(private_key.key_size, public_key.key_size) < 2048:
            raise ValueError("RSA 2048-bit keys required")
        return private_key, public_key
    except (OSError, ValueError, TypeError) as exc:
        raise HTTPException(503, "payment provider key configuration is invalid") from exc


def _notify_url(channel: str) -> str:
    origin = httpx.URL(settings.pay_notify_base_url)
    if origin.scheme != "https" or not origin.host or origin.host == "example.com":
        raise HTTPException(503, "payment callback URL is not configured")
    return f"{settings.pay_notify_base_url.rstrip('/')}/payments/notify/{channel}"


def _success(order_no: object, trade_no: object, amount: object) -> NotifyResult:
    if not isinstance(order_no, str) or not 1 <= len(order_no) <= 32:
        raise InvalidPaymentMessage("invalid order number")
    if not isinstance(trade_no, str) or not 1 <= len(trade_no) <= 64:
        raise InvalidPaymentMessage("invalid provider transaction number")
    if type(amount) is not int or amount <= 0:
        raise InvalidPaymentMessage("invalid amount")
    return NotifyResult(verified=True, order_no=order_no, out_trade_no=trade_no, amount_cents=amount)


class WechatPayGateway:
    _path = "/v3/pay/transactions/native"

    def __init__(self) -> None:
        if not all((settings.wechat_pay_app_id, settings.wechat_pay_mch_id,
                    settings.wechat_pay_merchant_serial, settings.wechat_pay_public_key_id)):
            raise HTTPException(503, "WeChat Pay is not configured")
        api_key = settings.wechat_pay_api_v3_key.encode()
        if len(api_key) != 32:
            raise HTTPException(503, "WeChat Pay API v3 key is not configured")
        self.decryptor = AESGCM(api_key)
        self.private_key, self.public_key = _keys(settings.wechat_pay_private_key_file,
                                                  settings.wechat_pay_public_key_file)

    def create_payment(self, db: Session, order: Order) -> dict:
        body = json.dumps({
            "appid": settings.wechat_pay_app_id,
            "mchid": settings.wechat_pay_mch_id,
            "description": order.course.title[:60],
            "out_trade_no": order.order_no,
            "notify_url": _notify_url("wechat"),
            "time_expire": (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat(timespec="seconds"),
            "amount": {"total": order.amount_cents, "currency": "CNY"},
        }, ensure_ascii=False, separators=(",", ":")).encode()
        timestamp = str(int(time.time()))
        nonce = secrets.token_hex(16)
        signature = _sign(self.private_key, f"POST\n{self._path}\n{timestamp}\n{nonce}\n".encode() + body + b"\n")
        authorization = ("WECHATPAY2-SHA256-RSA2048 "
                         f'mchid="{settings.wechat_pay_mch_id}",nonce_str="{nonce}",'
                         f'timestamp="{timestamp}",serial_no="{settings.wechat_pay_merchant_serial}",'
                         f'signature="{signature}"')
        try:
            response = httpx.post(
                f"https://api.mch.weixin.qq.com{self._path}", content=body, timeout=10,
                headers={"Authorization": authorization, "Accept": "application/json",
                         "Content-Type": "application/json", "Wechatpay-Serial": settings.wechat_pay_public_key_id},
            )
            response.raise_for_status()
            self._verify_message(response.headers, response.content)
            url = response.json()["code_url"]
            if not isinstance(url, str) or not url.startswith("weixin://wxpay/"):
                raise InvalidPaymentMessage("invalid checkout code URL")
        except (httpx.HTTPError, ValueError, TypeError, KeyError) as exc:
            raise HTTPException(502, "WeChat Pay checkout is unavailable") from exc
        return {"mode": "qr", "channel": "wechat", "code_url": url}

    def _verify_message(self, headers, body: bytes) -> None:
        timestamp = headers["Wechatpay-Timestamp"]
        if abs(int(time.time()) - int(timestamp)) > 300:
            raise InvalidPaymentMessage("expired WeChat Pay message")
        if headers["Wechatpay-Serial"] != settings.wechat_pay_public_key_id:
            raise InvalidPaymentMessage("unknown WeChat Pay key ID")
        nonce = headers["Wechatpay-Nonce"]
        message = f"{timestamp}\n{nonce}\n".encode() + body + b"\n"
        _verify(self.public_key, message, headers["Wechatpay-Signature"])

    async def verify_and_parse(self, request: Request) -> NotifyResult:
        try:
            body = await request.body()
            self._verify_message(request.headers, body)
            notification = json.loads(body)
            encrypted = notification["resource"]
            if notification["event_type"] != "TRANSACTION.SUCCESS" or encrypted["algorithm"] != "AEAD_AES_256_GCM":
                raise InvalidPaymentMessage("unexpected WeChat Pay event")
            plaintext = self.decryptor.decrypt(
                encrypted["nonce"].encode(), base64.b64decode(encrypted["ciphertext"], validate=True),
                encrypted.get("associated_data", "").encode(),
            )
            trade = json.loads(plaintext)
            if (trade["appid"] != settings.wechat_pay_app_id or trade["mchid"] != settings.wechat_pay_mch_id
                    or trade["trade_state"] != "SUCCESS" or trade["trade_type"] != "NATIVE"
                    or trade["amount"]["currency"] != "CNY"):
                raise InvalidPaymentMessage("unexpected WeChat Pay merchant or trade")
            return _success(trade["out_trade_no"], trade["transaction_id"], trade["amount"]["total"])
        except (InvalidTag, ValueError, TypeError, KeyError, AttributeError) as exc:
            raise HTTPException(400, "invalid WeChat Pay notification") from exc

    def ack_success(self) -> Response:
        return Response(status_code=204)


def _alipay_parameter_bytes(parameters: dict[str, str]) -> bytes:
    return "&".join(f"{key}={value}" for key, value in sorted(parameters.items()) if value).encode()


class AlipayGateway:
    def __init__(self) -> None:
        if not all((settings.alipay_app_id, settings.alipay_seller_id)):
            raise HTTPException(503, "Alipay is not configured")
        self.private_key, self.public_key = _keys(settings.alipay_private_key_file,
                                                  settings.alipay_public_key_file)

    def create_payment(self, db: Session, order: Order) -> dict:
        cents = order.amount_cents
        values = {
            "app_id": settings.alipay_app_id,
            "method": "alipay.trade.precreate",
            "format": "JSON",
            "charset": "utf-8",
            "sign_type": "RSA2",
            "version": "1.0",
            "timestamp": datetime.now(timezone(timedelta(hours=8))).strftime("%Y-%m-%d %H:%M:%S"),
            "notify_url": _notify_url("alipay"),
            "biz_content": json.dumps({
                "out_trade_no": order.order_no,
                "total_amount": f"{cents // 100}.{cents % 100:02d}",
                "subject": order.course.title[:80],
                "timeout_express": "15m",
            }, ensure_ascii=False, separators=(",", ":")),
        }
        values["sign"] = _sign(self.private_key, _alipay_parameter_bytes(values))
        try:
            response = httpx.post("https://openapi.alipay.com/gateway.do", data=values, timeout=10)
            response.raise_for_status()
            envelope = json.loads(response.content)
            key = "alipay_trade_precreate_response"
            text = response.content.decode("utf-8")
            # The gateway signs the verbatim response value, including JSON formatting.
            start = re.match(r'\s*\{\s*"alipay_trade_precreate_response"\s*:\s*', text)
            if not start:
                raise InvalidPaymentMessage("unexpected Alipay response envelope")
            _, end = json.JSONDecoder().raw_decode(text, start.end())
            _verify(self.public_key, text[start.end():end].encode(), envelope["sign"])
            result = envelope[key]
            if result["code"] != "10000" or result["out_trade_no"] != order.order_no:
                raise InvalidPaymentMessage("Alipay rejected the order")
            url = result["qr_code"]
            if not isinstance(url, str) or not url.startswith("https://"):
                raise InvalidPaymentMessage("invalid checkout code URL")
        except (httpx.HTTPError, ValueError, TypeError, KeyError) as exc:
            raise HTTPException(502, "Alipay checkout is unavailable") from exc
        return {"mode": "qr", "channel": "alipay", "code_url": url}

    async def verify_and_parse(self, request: Request) -> NotifyResult:
        try:
            form = await request.form(max_fields=40, max_files=0)
            entries = form.multi_items()
            values = dict(entries)
            if len(values) != len(entries) or not all(isinstance(value, str) for value in values.values()):
                raise InvalidPaymentMessage("invalid form fields")
            signature = values.pop("sign")
            if values.pop("sign_type") != "RSA2":
                raise InvalidPaymentMessage("unsupported signature type")
            _verify(self.public_key, _alipay_parameter_bytes(values), signature)
            if (values["app_id"] != settings.alipay_app_id or values["seller_id"] != settings.alipay_seller_id
                    or values["trade_status"] not in {"TRADE_SUCCESS", "TRADE_FINISHED"}):
                raise InvalidPaymentMessage("unexpected Alipay merchant or trade")
            amount = values["total_amount"]
            if not re.fullmatch(r"\d{1,10}(?:\.\d{1,2})?", amount, re.ASCII):
                raise InvalidPaymentMessage("invalid amount")
            whole, _, fraction = amount.partition(".")
            cents = int(whole) * 100 + int(fraction.ljust(2, "0"))
            return _success(values["out_trade_no"], values["trade_no"], cents)
        except (ValueError, TypeError, KeyError) as exc:
            raise HTTPException(400, "invalid Alipay notification") from exc

    def ack_success(self) -> Response:
        return PlainTextResponse("success")
