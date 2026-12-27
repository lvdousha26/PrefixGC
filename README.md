# PrefixGC: Where to Reclaim Context in Streaming Code Readers

[Project page](https://lvdousha26.github.io/PrefixGC/) · [Interactive results](https://lvdousha26.github.io/PrefixGC/#results) · [CPU example](#try-the-paper-example) · [Core implementation](#implementation-guide)

When a code reader has to process every incoming page, where should it shorten the prompt? With exact prefix caching, the first edit determines how much cached work survives. PrefixGC starts at the latest page from which it can still free enough space.

## Abstract

A code assistant can keep a file in its prompt and still process it twice. With exact prefix caching, one earlier edit invalidates all later states. On 72 SWE-bench Lite issues, 95.20% of the tokens rebuilt by online BM25 came from pages shared by consecutive prompts. If every new page must be read, where should the reader edit to free space? PrefixGC replaces pages with short records. We prove when every optimal batch without redundant replacements starts at the latest feasible page. A linear scan tests whether that start forces a unique batch. Across three overlapping 40-issue samples, PrefixGC reduced recomputation by 92.06%, 93.12% and 92.06% versus online BM25. Total token processing fell by 30.43–33.60%. On 40 further issues with reachable targets, Qwen 7B and Granite 2B processed 33.71% and 35.92% fewer tokens. Two scans matched all 94 Qwen selections. In offline replay at 14,000/12,000 encoded tokens, deleting trailing pages without records gave an upper bound below PrefixGC's measured cost but preserved fewer patch lines on intact pages. Lower cost did not establish better localization. Granite identified 20 files correctly versus 25 for BM25 and 33 given only issues and filenames. Core code is available at [lvdousha26/PrefixGC](https://github.com/lvdousha26/PrefixGC).

## Results

### File localization on SWE-bench Lite

We ran Qwen2.5-Coder-7B-Instruct on an RTX 5090. Each streaming policy read every page before choosing a file with a fresh cache. The three 40-issue samples overlap. The first row counts each issue once in an exploratory analysis. The seeds change the issues sampled within each repository. Decoding is greedy.

| Issues | Less recomputation | Fewer total tokens | PrefixGC correct | BM25 correct | Issue + names correct |
| --- | ---: | ---: | ---: | ---: | ---: |
| All 72 | 93.04% | 32.99% | 27 / 72 | 27 / 72 | 28 / 72 |
| Original | 92.06% | 31.39% | 18 / 40 | 17 / 40 | 17 / 40 |
| Seed 1 | 93.12% | 33.60% | 15 / 40 | 16 / 40 | 16 / 40 |
| Seed 2 | 92.06% | 30.43% | 15 / 40 | 15 / 40 | 16 / 40 |

Both reductions use online BM25 as the reference. PrefixGC targets 12,000 logical tokens after crossing 14,000. Online BM25 can reload pages and fill the 16,128-token read budget. Total tokens include the final answer. Across the 72 issues, paired resampling of ten repositories gave a 95% interval of 28.47–36.15% for the reduction in total tokens. Over 676 reads on 72 distinct issues, read time fell from 393.70 to 261.51 seconds. Only 32 issues had a target file among the candidates. On seed 1, PrefixGC missed the requirement to preserve accuracy. The issue-and-filenames control skipped reading the code. These results measure file choices, without testing repairs.

### What changes at the first edit?

We compared PrefixGC with our GreedyDual-Size-Frequency (GDSF) variant at the first reclamation on each of the 72 distinct issues. Both policies used 14,000/12,000 logical thresholds, captured attention and shortened the same number of pages at the same read. The table counts old tokens rebuilt at that read only.

| First edit | GDSF | PrefixGC | Saved |
| --- | ---: | ---: | ---: |
| Later (56) | 294,925 | 21,670 | 273,255 |
| Same (16) | 820 | 4,412 | −3,592 |
| All (72) | 295,745 | 26,082 | 269,663 |

PrefixGC made its first edit farther into the prompt on 56 issues. In these pairs, 291,284 extra cache hits outweighed 18,029 additional prompt tokens. When both policies started at the same page, PrefixGC spent 3,592 more tokens in total. This post hoc comparison uses measured calls. The policies also differ in which pages they can edit and how they retain excerpts.

[Download first-edit pairs by group (CSV)](https://lvdousha26.github.io/PrefixGC/first-edit.csv)

### Two models on 40 new issues

All 40 issues had a reachable target. Each score counts correct choices out of 40. Token reductions compare the full PrefixGC policy with online BM25 on the same model.

| Model | Fewer total tokens | PrefixGC | BM25 | Issue + names |
| --- | ---: | ---: | ---: | ---: |
| Qwen 7B | 33.71% | 33 | 32 | 36 |
| Granite 2B | 35.92% | 20 | 25 | 33 |

Leaving out one repository at a time gave total token savings of 32.55–35.81% for Qwen and 35.06–36.54% for Granite. Two simple scans matched all 94 Qwen selections. The exact solver showed no additional benefit on those decisions. Granite chose five fewer files correctly than BM25.

### What if pages can be deleted outright?

We replayed the recorded page lengths offline for the 72 distinct issues and the 40 new issues with reachable targets. One rule deletes whole pages from the end when an arrival would exceed 14,000 tokens, stopping once the prompt fits 12,000. The other deletes only enough to fit the 16,128-token cap. Both count separators and leave no replacement records.

Each cell shows total tokens including the final answer, then the fraction of reachable patch lines on intact pages. PrefixGC counts are measured. The ≤ values are upper bounds for deletion with exact prefix reuse.

| Model · issues | PrefixGC | 14k → 12k | 16,128 cap |
| --- | ---: | ---: | ---: |
| Qwen 7B · 72 | 2,468,156<br>45 / 71 | ≤2,402,513<br>42 / 71 | ≤2,588,375<br>57 / 71 |
| Qwen 7B · 40 | 1,371,984<br>45 / 112 | ≤1,338,992<br>41 / 112 | ≤1,444,528<br>85 / 112 |
| Granite 2B · 40 | 1,469,334<br>37 / 112 | ≤1,418,993<br>36 / 112 | ≤1,540,509<br>78 / 112 |

At 14,000/12,000, even the upper bounds fall below PrefixGC's measured costs. The trade-off is 3, 4 and 1 fewer intact lines, respectively. Waiting for the hard cap retains more lines. Its higher bounds alone cannot tell us which policy costs less. We did not measure accuracy or latency for these layouts.

[Download the trimming bounds (CSV)](https://lvdousha26.github.io/PrefixGC/trimming-bounds.csv)

### When an additional edit helps

On 24 controlled questions, enabling one extra tail edit reduced recomputation by 80.16% and total tokens by 11.15% in the pressure order. On the four packages absent from development, correct answers fell from 5/16 to 4/16. In reverse order the edit never fired and both policies processed 762,577 tokens. Direct lookup reached the same 6/24 score as the extra edit in pressure order while processing 68,227 tokens versus 796,965.

### Separate extension on an RTX 4090

On 32 function identification questions from 16 Python projects, Qwen 7B used a separate trimming policy without batch selection. Both trimming variants rebuilt zero old tokens during reading. Adding question-based admission raised the correct count from 16 to 22 in forward order and from 17 to 20 in reverse order. The reverse-order accuracy difference versus trimming alone was +9.375 percentage points with a 95% project-level interval of [−3.125, 21.875]. Using only descriptions and names yielded 26 correct. The two orders reuse the same questions. Compared with trimming alone, admission saved 7.58% of total tokens in forward order and 9.87% in reverse. Shorter final prompts accounted for over 99% of both savings.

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
