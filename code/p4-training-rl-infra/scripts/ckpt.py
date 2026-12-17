# ckpt.py —— 保存/恢复训练状态（含 RNG 与 step）
import os, random
import numpy as np, torch

def save(ckpt_dir, model, opt, sched, step):
    os.makedirs(ckpt_dir, exist_ok=True)
    tmp = ckpt_dir + ".tmp"
    os.makedirs(tmp, exist_ok=True)
    torch.save(model.state_dict(), f"{tmp}/model.pt")
    torch.save(opt.state_dict(), f"{tmp}/opt.pt")
    torch.save(sched.state_dict(), f"{tmp}/sched.pt")
    torch.save({"step": step, "rng": random.getstate(),
                "np": np.random.get_state(), "torch": torch.get_rng_state()}, f"{tmp}/meta.pt")
    os.replace(tmp, ckpt_dir)          # 原子替换：写一半不会污染旧 checkpoint

def load(ckpt_dir, model, opt, sched):
    model.load_state_dict(torch.load(f"{ckpt_dir}/model.pt"))
    opt.load_state_dict(torch.load(f"{ckpt_dir}/opt.pt"))
    sched.load_state_dict(torch.load(f"{ckpt_dir}/sched.pt"))
    meta = torch.load(f"{ckpt_dir}/meta.pt")
    random.setstate(meta["rng"]); np.random.set_state(meta["np"]); torch.set_rng_state(meta["torch"])
    return meta["step"]
