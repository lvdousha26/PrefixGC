"""PrefixGC manages the reusable prefix of a streaming code reader."""

from .core.page import ResolutionEnum, SemanticPage, PageURI, TombstoneStub
from .core.page_table import SemanticPageTable
from .core.attention_probe import AttentionProbe, ProbeResult
from .core.gdsf_gc import GenerationalContextManager, GCEvent, StepResult

__version__ = "0.1.0"

__all__ = [
    "ResolutionEnum",
    "SemanticPage",
    "PageURI",
    "TombstoneStub",
    "SemanticPageTable",
    "AttentionProbe",
    "ProbeResult",
    "GenerationalContextManager",
    "GCEvent",
    "StepResult",
    "__version__",
]
