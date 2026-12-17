"""Train a small PyTorch classifier and verify a reproducible CPU checkpoint."""

import argparse
from pathlib import Path

import torch
from torch import nn


def build_split(seed):
    generator = torch.Generator().manual_seed(seed)
    features = torch.randn(384, 4, generator=generator)
    labels = (features[:, 0] + features[:, 1] * features[:, 2] - 0.3 * features[:, 3] > 0).long()
    order = torch.randperm(len(labels), generator=generator)
    train, validation = order[:288], order[288:]
    return features[train], labels[train], features[validation], labels[validation]


def evaluate(model, features, labels):
    model.eval()
    with torch.inference_mode():
        logits = model(features)
        return nn.functional.cross_entropy(logits, labels).item(), (logits.argmax(1) == labels).float().mean().item()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seed", type=int, default=2026)
    parser.add_argument("--epochs", type=int, default=12, help="训练结束时的总轮数")
    parser.add_argument("--checkpoint", type=Path, default=Path("training-state.pt"))
    parser.add_argument("--resume", action="store_true")
    args = parser.parse_args()
    if args.epochs < 1:
        parser.error("--epochs 必须大于零")

    torch.set_num_threads(1)
    torch.manual_seed(args.seed)
    train_x, train_y, valid_x, valid_y = build_split(args.seed)
    model = nn.Sequential(nn.Linear(4, 16), nn.ReLU(), nn.Linear(16, 2))
    optimizer = torch.optim.AdamW(model.parameters(), lr=0.015)
    start_epoch = 0
    if args.resume:
        state = torch.load(args.checkpoint, map_location="cpu", weights_only=True)
        if args.seed != state["seed"] or args.epochs <= state["epoch"]:
            parser.error("续训需使用同一随机种子，并指定更大的总轮数")
        model.load_state_dict(state["model"])
        optimizer.load_state_dict(state["optimizer"])
        torch.set_rng_state(state["rng"])
        start_epoch = state["epoch"]

    initial_loss, _ = evaluate(model, valid_x, valid_y)
    print(f"epoch={start_epoch} validation_loss={initial_loss:.6f}")
    for epoch in range(start_epoch, args.epochs):
        model.train()
        for batch in torch.randperm(len(train_y)).split(32):
            optimizer.zero_grad(set_to_none=True)
            loss = nn.functional.cross_entropy(model(train_x[batch]), train_y[batch])
            loss.backward()
            optimizer.step()
        loss, accuracy = evaluate(model, valid_x, valid_y)
        print(f"epoch={epoch + 1} validation_loss={loss:.6f} accuracy={accuracy:.4f}")

    args.checkpoint.parent.mkdir(parents=True, exist_ok=True)
    temporary = args.checkpoint.with_suffix(args.checkpoint.suffix + ".tmp")
    torch.save({"epoch": args.epochs, "seed": args.seed, "model": model.state_dict(),
                "optimizer": optimizer.state_dict(), "rng": torch.get_rng_state()}, temporary)
    temporary.replace(args.checkpoint)


if __name__ == "__main__":
    main()
