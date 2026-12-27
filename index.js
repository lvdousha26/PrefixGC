const samples = [
  [
    {
      "total_tokens": 2468156,
      "rebuilt_tokens": 76258,
      "mean_read_ttft_ms": 285.914,
      "correct": 27,
      "issues": 72,
      "reachable_issues": 32,
      "no_code": 28,
      "intact_old_lines": 45,
      "reachable_old_lines": 71,
      "read_wall_seconds": 261.509
    },
    {
      "total_tokens": 3683137,
      "rebuilt_tokens": 1095241,
      "mean_read_ttft_ms": 516.406,
      "correct": 27,
      "issues": 72,
      "reachable_issues": 32,
      "no_code": 28,
      "intact_old_lines": 71,
      "reachable_old_lines": 71,
      "read_wall_seconds": 393.699
    }
  ],
  [
    {
      "total_tokens": 1370815,
      "rebuilt_tokens": 44393,
      "mean_read_ttft_ms": 278.65,
      "correct": 18,
      "issues": 40,
      "reachable_issues": 19,
      "no_code": 17,
      "intact_old_lines": 21,
      "reachable_old_lines": 43,
      "read_wall_seconds": 137.83
    },
    {
      "total_tokens": 1997983,
      "rebuilt_tokens": 558917,
      "mean_read_ttft_ms": 492.223,
      "correct": 17,
      "issues": 40,
      "reachable_issues": 19,
      "no_code": 17,
      "intact_old_lines": 43,
      "reachable_old_lines": 43,
      "read_wall_seconds": 208.586
    }
  ],
  [
    {
      "total_tokens": 1373850,
      "rebuilt_tokens": 43528,
      "mean_read_ttft_ms": 299.187,
      "correct": 15,
      "issues": 40,
      "reachable_issues": 19,
      "no_code": 16,
      "intact_old_lines": 29,
      "reachable_old_lines": 39,
      "read_wall_seconds": 155.779
    },
    {
      "total_tokens": 2068923,
      "rebuilt_tokens": 632481,
      "mean_read_ttft_ms": 541.068,
      "correct": 16,
      "issues": 40,
      "reachable_issues": 19,
      "no_code": 16,
      "intact_old_lines": 39,
      "reachable_old_lines": 39,
      "read_wall_seconds": 229.232
    }
  ],
  [
    {
      "total_tokens": 1376183,
      "rebuilt_tokens": 43125,
      "mean_read_ttft_ms": 280.879,
      "correct": 15,
      "issues": 40,
      "reachable_issues": 17,
      "no_code": 16,
      "intact_old_lines": 22,
      "reachable_old_lines": 30,
      "read_wall_seconds": 144.388
    },
    {
      "total_tokens": 1978233,
      "rebuilt_tokens": 542913,
      "mean_read_ttft_ms": 491.794,
      "correct": 15,
      "issues": 40,
      "reachable_issues": 17,
      "no_code": 16,
      "intact_old_lines": 30,
      "reachable_old_lines": 30,
      "read_wall_seconds": 208.946
    }
  ]
];

const number = value => value.toLocaleString("en-US");
const pages = document.querySelectorAll(".source button");
const trial = document.querySelector("#trial");
const message = document.querySelector(".comparison");

function showEdit(position) {
  const label = pages[position].textContent;
  const cost = (pages.length - position - 1) * 1024 + 256;
  const difference = 4352 - cost;
  pages.forEach((button, index) => {
    button.setAttribute("aria-pressed", String(index === position));
  });
  trial.querySelectorAll(".strip span").forEach((page, index) => {
    page.classList.toggle("redo", index > position);
    page.classList.toggle("stub", index === position);
  });
  trial.querySelector("strong").textContent = "Edit " + label;
  trial.querySelector("b").textContent = number(cost);
  if (difference === 0) {
    message.textContent = "Both edits start at B and rebuild 4,352 tokens.";
    return;
  }
  const count = document.createElement("strong");
  count.textContent = number(Math.abs(difference));
  message.replaceChildren("Editing " + label + " instead of B " +
    (difference > 0 ? "saves " : "adds "), count, " tokens of recomputation.");
}
pages.forEach((button, index) => button.addEventListener("click", () => showEdit(index)));


const bars = document.querySelectorAll(".bar");
const metrics = document.querySelectorAll(".chart tbody tr");
const saving = (value, reference) => (100 * (1 - value / reference)).toFixed(2) + "%";

function showSample(index) {
  const pair = samples[index];
  const [ours, baseline] = pair;
  pair.forEach((data, column) => {
    bars[column].querySelector("i").style.width = 100 * data.total_tokens / baseline.total_tokens + "%";
    bars[column].querySelector("strong").textContent = number(data.total_tokens);
    const values = [
      number(data.rebuilt_tokens),
      data.read_wall_seconds.toFixed(2) + " s",
      Math.round(data.mean_read_ttft_ms) + " ms",
      data.correct + " / " + data.issues,
      data.intact_old_lines + " / " + data.reachable_old_lines
    ];
    metrics.forEach((row, i) => { row.cells[column + 1].textContent = values[i]; });
  });
  document.querySelector(".delta").textContent =
    saving(ours.total_tokens, baseline.total_tokens) + " fewer total tokens · " +
    saving(ours.rebuilt_tokens, baseline.rebuilt_tokens) + " less recomputation";
  document.querySelector(".chart caption").textContent =
    "Streaming results for " + ours.issues + " issues";
  document.querySelector(".control").textContent =
    "A target file was available for " + ours.reachable_issues + " of " + ours.issues +
    " issues. With only issues and filenames, Qwen answered " + ours.no_code +
    " of " + ours.issues + " correctly.";
}
document.querySelectorAll("input[name=sample]").forEach(input => {
  input.addEventListener("change", () => showSample(input.value));
  if (input.checked) showSample(input.value);
});
