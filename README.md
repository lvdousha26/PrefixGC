# PrefixGC: Where to Reclaim Context in Streaming Code Readers

[Project page](https://lvdousha26.github.io/PrefixGC/) · [Interactive results](https://lvdousha26.github.io/PrefixGC/#results) · [CPU example](#try-the-paper-example) · [Core implementation](#implementation-guide)

When a code reader has to process every incoming page, where should it shorten the prompt? With exact prefix caching, the first edit determines how much cached work survives. PrefixGC starts at the latest page from which it can still free enough space.

## Abstract

A code assistant can retain a file in its prompt and still have to process it again. Under exact prefix caching, a single earlier change invalidates all later states. On 72 SWE-bench Lite issues, 95.20% of the old tokens that online BM25 rebuilt belonged to pages also present in the preceding prompt. We ask where a reader that must process every arrival should edit to free a given amount of space. PrefixGC finds the latest feasible first edit. For fixed replacements, we establish when every optimal batch without redundant edits starts there. A scan tests whether the suffix starting there contains only one irreducible batch. Across three overlapping 40-issue samples covering those 72 issues, PrefixGC reduced recomputation by 92.06%, 93.12% and 92.06% relative to online BM25. Total work fell by 30.43–33.60%. On 40 further issues with reachable targets, Qwen 7B and Granite 2B processed 33.71% and 35.92% fewer tokens. Two simple scans matched all 94 Qwen selections. Granite identified the correct file on 20 issues versus 25 for BM25 and 33 given only issues and filenames. Prefix preservation saved work on mandatory reads without establishing better localization. Core code is available at [lvdousha26/PrefixGC](https://github.com/lvdousha26/PrefixGC).

## Results

### File localization on SWE-bench Lite

We ran Qwen2.5-Coder-7B-Instruct on an RTX 5090. Each policy read every page before choosing a file with a fresh cache. The three 40-issue samples overlap. The first row counts each issue once in an exploratory analysis. The seeds change the issues sampled within each repository. Decoding is greedy.

| Issues | Less recomputation | Fewer total tokens | PrefixGC correct | BM25 correct | Issue + names correct |
| --- | ---: | ---: | ---: | ---: | ---: |
| All 72 | 93.04% | 32.99% | 27 / 72 | 27 / 72 | 28 / 72 |
| Original | 92.06% | 31.39% | 18 / 40 | 17 / 40 | 17 / 40 |
| Seed 1 | 93.12% | 33.60% | 15 / 40 | 16 / 40 | 16 / 40 |
| Seed 2 | 92.06% | 30.43% | 15 / 40 | 15 / 40 | 16 / 40 |

Both reductions use online BM25 as the reference. PrefixGC targets 12,000 logical tokens after crossing 14,000. Online BM25 can reload pages and fill the 16,128-token read budget. Total tokens include the final answer. Over 676 reads on 72 distinct issues, read time fell from 393.70 to 261.51 seconds. Only 32 issues had a target file among the candidates. On seed 1, PrefixGC missed the requirement to preserve accuracy. The issue-and-filenames control skipped reading the code. These results measure file choices, without testing repairs.

### Two models on 40 new issues

All 40 issues had a reachable target. Each score counts correct choices out of 40. Token reductions compare the full PrefixGC policy with online BM25 on the same model.

| Model | Fewer total tokens | PrefixGC | BM25 | Issue + names |
| --- | ---: | ---: | ---: | ---: |
| Qwen 7B | 33.71% | 33 | 32 | 36 |
| Granite 2B | 35.92% | 20 | 25 | 33 |

Two simpler scans matched all 94 Qwen selections. The measurements establish savings for the full policy. They leave the separate contribution of the exact solver unresolved. Granite chose five fewer files correctly than BM25.

### When an additional edit helps

On 24 controlled questions, enabling one extra tail edit reduced recomputation by 80.16% and total tokens by 11.15% in the pressure order. In reverse order the edit never fired and both policies processed 762,577 tokens. Direct lookup reached the same 6/24 score as the extra edit in pressure order while processing 68,227 tokens versus 796,965.

### Separate extension on an RTX 4090

On 32 function identification questions from 16 Python projects, Qwen 7B used a separate trimming policy without batch selection. Both trimming variants rebuilt zero old tokens during reading. Adding question-based admission raised the correct count from 16 to 22 in forward order and from 17 to 20 in reverse order. The reverse-order accuracy difference versus trimming alone was +9.375 percentage points with a 95% project-level interval of [−3.125, 21.875]. Using only descriptions and names yielded 26 correct. The two orders reuse the same questions.

| Order | Fewer total tokens | Less elapsed time | Admission + trim | Trim only | BM25 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Forward | 55.93% | 64.00% | 22 | 16 | 18 |
| Reverse | 56.41% | 63.80% | 20 | 17 | 12 |

Savings compare admission plus trimming with online BM25 and include the final answer. The last three columns count correct choices out of 32. BM25 could read more tokens and reload pages.

[All five streaming policies (CSV)](https://lvdousha26.github.io/PrefixGC/results.csv) · [Controls, cross-model results, tail ablation and trimming (CSV)](https://lvdousha26.github.io/PrefixGC/studies.csv)

## Try the paper example

Use Python 3.10 or newer. Start in a fresh virtual environment. The Python import path remains `attnfs` for compatibility.

```bash
git clone https://github.com/lvdousha26/PrefixGC.git
cd PrefixGC
python -m pip install -r requirements.txt
python -m examples.read6
python -m scripts.run_tests
```

The example and tests run on CPU without downloading model weights. Both use `RunLogger` and save records under `outputs/runs/<id>/`. Keep those directories private. Run metadata includes the host, working directory and command arguments.

### Read six, step by step

[The input](examples/read6.json) contains numerical page spans, stub lengths, prior credits and token counts from the sixth read of the pressure-order example in Figures 2 and 3. Page IDs are zero-based.

| Decision | Expected replay |
| --- | --- |
| Free at least 2,793 tokens | P5 alone frees 2,618. P4 frees 3,265, so the initial batch contains P4 (`tool_3`). |
| Test a tail edit | The selector proposes P5 (`tool_4`). The estimated suffix with bare stubs shrinks from 2,694 to 76 tokens. |
| Allocate excerpts | The allowance is 469 tokens. Subtracting 76 leaves 393, split into quotas of 261 for P4 and 132 for P5. |

The replay ends at the proposal and allocation stage. It does not reconstruct the source text, accept the trial, execute the model or measure latency. The regression suite also checks acceptance and rollback with synthetic source pages.

## Implementation guide

| Paper component | Entry point |
| --- | --- |
| Page boundaries and token IDs | [Page table](attnfs/core/page_table.py) and [context manager](attnfs/core/gdsf_gc.py) |
| Shared rebuild cost and exact batch selection | [initial_batch](attnfs/stream.py) calls [choose](attnfs/core/joint_gc.py) with `variant="no_value"`. The generic default uses a different objective. |
| Trial and rollback | [extension and compress](attnfs/core/p3_tail.py) |
| Excerpt limits, line ranking and re-encoding | [allocate, excerpt and protect](attnfs/core/p2_guard.py) |
| Reservation and loss checks | [Bank](attnfs/core/p4_bank.py) and [LossBank](attnfs/core/p5_loss.py) |
| Attention credit | [AttentionProbe](attnfs/core/attention_probe.py) and [capture checks](attnfs/engine/capture.py) |
| Incremental inference | [HFHookBackend](attnfs/engine/hf_hook_backend.py) |

The exact selector supports up to 27 eligible pages. It uses previous-prompt spans, excluding the incoming page. The manager encodes chunks separately and assigns the separator to the following chunk. Pass the resulting token IDs to the backend to preserve alignment.

For the localization policy, apply `LossBank("safe")` after the initial selection, reusing one bank per stream. The controlled tail comparison uses `protect` for the baseline and `compress` with the `tail` policy for the intervention. The final answer starts with an empty cache.

## Scope

The optional Hugging Face backend requires a compatible PyTorch, Transformers and Accelerate installation. The default tests exercise alignment without loading a model. This release excludes experiment orchestration, benchmark source code, patch labels, model weights, private run logs and infrastructure settings. Reproducing the full hardware experiments requires additional inputs and setup.

## License

The code is distributed under the [MIT License](LICENSE).
