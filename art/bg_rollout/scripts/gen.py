"""调用画图接口。用法：python gen.py <out.png> <prompt文件> [参考图...]
端点从环境变量 IMG_URL、密钥从 IMG_KEY 读（都不写进文件）。失败重试 3 次。"""
import json, os, subprocess, sys, time

URL = os.environ["IMG_URL"]  # 出图端点从环境变量读，不写进仓库
H = ["-H", f"Authorization: Bearer {os.environ['IMG_KEY']}", "-H", "ngrok-skip-browser-warning: 1"]


def gen(out, prompt, refs, size="1536x1024"):
    for attempt in range(4):
        cmd = ["curl", "-s", "--max-time", "180", URL, *H, "-F", f"prompt={prompt}", "-F", f"size={size}", "-F", "n=1", "-F", "wait=true"]
        for r in refs:
            cmd += ["-F", f"image=@{r}"]
        try:
            r = subprocess.run(cmd, capture_output=True, text=True, timeout=200)
            j = json.loads(r.stdout)
            if j.get("status") != "failed" and j.get("images"):
                u = j["images"][0]["fullUrl"]
                subprocess.run(["curl", "-s", "--max-time", "120", "-o", out, u, *H], check=True)
                print("ok", out); return True
            print("fail", r.stdout[:300])
        except Exception as e:
            print("err", e)
        time.sleep(10 * (attempt + 1))
    return False


if __name__ == "__main__":
    out, pf, *refs = sys.argv[1:]
    sys.exit(0 if gen(out, open(pf, encoding="utf-8").read(), refs, os.environ.get("SIZE", "1536x1024")) else 1)
