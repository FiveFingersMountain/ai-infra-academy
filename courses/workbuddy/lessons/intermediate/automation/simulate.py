"""Replay the course's synthetic events and print decisions. No services are called."""

import csv
from pathlib import Path


def replay(events):
    generated_keys = set()
    for event in events:
        key = (event["week"], event["source"])
        if event["authorized"] != "yes" or event["source"] != "ops":
            result = "停止：未获授权或来源不在白名单"
        elif event["material_ready"] != "yes":
            result = "停止：缺少输入"
        elif key in generated_keys:
            result = "跳过：同一业务键已处理"
        else:
            result = "草稿候选：待人工复核"
            generated_keys.add(key)
        yield event["event_id"], "/".join(key), result


if __name__ == "__main__":
    path = Path(__file__).with_name("events.csv")
    with path.open(encoding="utf-8-sig", newline="") as source:
        for event_id, key, status in replay(csv.DictReader(source)):
            print(f"{event_id} | {key} | {status}")
