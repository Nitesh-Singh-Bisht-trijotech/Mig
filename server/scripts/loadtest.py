import asyncio, os, random, statistics, sys, time
from openai import AsyncOpenAI

client = AsyncOpenAI(
    base_url=os.getenv("LLM_BASE_URL", "http://localhost:8010/v1"),
    api_key=os.environ["VLLM_API_KEY"],
)
MODEL = os.getenv("LLM_MODEL", "my-llm")
THINK = os.getenv("THINK", "false").lower() == "true"
MAXTOK = int(os.getenv("MAXTOK", "300"))

async def one():
    prompt = (f"[{random.random()}] "
              + ("The quick brown fox jumps over the lazy dog. " * int(os.getenv("FILLER", "0")))
              + "\n\nWrite a detailed explanation of how a REST API works, with an example.")
    t0 = time.perf_counter()
    ttft = None
    out_toks = prompt_toks = 0
    stream = await client.chat.completions.create(
        model=MODEL, max_tokens=MAXTOK, stream=True,
        stream_options={"include_usage": True},
        extra_body={"chat_template_kwargs": {"enable_thinking": THINK}},
        messages=[{"role": "user", "content": prompt}],
    )
    async for chunk in stream:
        if chunk.choices:
            d = chunk.choices[0].delta
            got = (d.content or getattr(d, "reasoning", None)
                   or getattr(d, "reasoning_content", None))
            if got and ttft is None:
                ttft = time.perf_counter() - t0
        if chunk.usage:
            out_toks = chunk.usage.completion_tokens
            prompt_toks = chunk.usage.prompt_tokens
    total = time.perf_counter() - t0
    decode = max(total - (ttft or 0), 1e-6)
    return ttft, total, out_toks / decode, prompt_toks

def pct(xs, p):
    xs = sorted(xs)
    return xs[min(len(xs) - 1, int(len(xs) * p))]

async def run(n):
    t = time.perf_counter()
    res = await asyncio.gather(*[one() for _ in range(n)], return_exceptions=True)
    wall = time.perf_counter() - t
    excs = [r for r in res if isinstance(r, Exception)]
    ok = [r for r in res if not isinstance(r, Exception) and r[0] is not None]
    empty = len(res) - len(excs) - len(ok)
    if not ok:
        print(f"N={n}: no tokens received | exceptions={len(excs)} empty={empty} | first exception: {excs[0]!r}" if excs
              else f"N={n}: requests finished but returned no tokens (empty={empty})")
        return
    ttfts = [r[0] for r in ok]
    tps = [r[2] for r in ok]
    print(f"N={n:>3} | exceptions={len(excs)} empty={empty} | prompt~{ok[0][3]} tok | "
          f"TTFT p50={statistics.median(ttfts):.2f}s p95={pct(ttfts,0.95):.2f}s | "
          f"tok/s per user p50={statistics.median(tps):.1f} min={min(tps):.1f} | wall={wall:.1f}s")

async def main():
    await one()  # warm-up
    for n in [int(x) for x in sys.argv[1:]] or [1, 5, 10, 20]:
        await run(n)

asyncio.run(main())
