"""Train and compare unigram and bigram language models with held-out text."""

import argparse
import math
from collections import Counter, defaultdict
from pathlib import Path

START, END, UNKNOWN = "<s>", "</s>", "<unk>"
TRAIN = ["部署 服务 观察 延迟", "部署 模型 观察 延迟", "构建 服务 记录 日志",
         "构建 模型 记录 指标", "部署 服务 记录 指标", "构建 服务 观察 吞吐"]
EVALUATION = ["部署 服务 观察 吞吐", "构建 模型 记录 日志", "部署 模型 观察 质量"]


class LanguageModel:
    def __init__(self, lines, order, alpha):
        self.order = order
        self.alpha = alpha
        self.vocabulary = {END, UNKNOWN} | {word for line in lines for word in line.split()}
        self.counts = defaultdict(Counter)
        for line in lines:
            for context, token in self.events(line):
                self.counts[context][token] += 1

    def events(self, line):
        previous = START
        for word in [*line.split(), END]:
            token = word if word in self.vocabulary else UNKNOWN
            yield previous if self.order == 2 else START, token
            previous = token

    def probability(self, context, token):
        counter = self.counts.get(context, {})
        return (counter.get(token, 0) + self.alpha) / (sum(counter.values()) + self.alpha * len(self.vocabulary))

    def measure(self, lines):
        events = [event for line in lines for event in self.events(line)]
        losses = [-math.log(self.probability(context, token)) for context, token in events]
        nll = sum(losses) / len(losses)
        return {"tokens": len(events), "unknown": sum(token == UNKNOWN for _, token in events),
                "nll": round(nll, 4), "perplexity": round(math.exp(nll), 4)}


def load_lines(path, default):
    lines = default if path is None else path.read_text(encoding="utf-8").splitlines()
    lines = [line.strip() for line in lines if line.strip()]
    if not lines or any({START, END, UNKNOWN}.intersection(line.split()) for line in lines):
        raise ValueError("语料需含至少一行，并保留 <s>、</s>、<unk> 为内部标记")
    return lines


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--train", type=Path)
    parser.add_argument("--eval", type=Path)
    parser.add_argument("--alpha", type=float, default=0.5)
    args = parser.parse_args()
    if not math.isfinite(args.alpha) or args.alpha <= 0:
        parser.error("--alpha 必须为正数")
    train, evaluation = load_lines(args.train, TRAIN), load_lines(args.eval, EVALUATION)
    if set(train).intersection(evaluation):
        parser.error("训练集与验证集存在相同句子")
    for order in (1, 2):
        model = LanguageModel(train, order, args.alpha)
        for context in [START, *model.vocabulary]:
            assert math.isclose(sum(model.probability(context, w) for w in model.vocabulary), 1.0)
        print(f"{order}-gram", model.measure(evaluation))


if __name__ == "__main__":
    main()
