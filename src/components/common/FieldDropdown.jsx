import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";

/** Custom-select used on Opening Stock / Closing Stock / Adjustments.
 * Renders its option panel through a portal to <body> with fixed
 * positioning tracked to the trigger's own bounding rect — it must NOT
 * live inside the trigger's DOM subtree, because every one of these forms
 * sits inside a .glass-card, and .glass-card has overflow:hidden (needed
 * for its own decorative gradient), which was clipping the panel and
 * hiding every option past the card's visible edge.
 */
export default function FieldDropdown({ value, onChange, options, placeholder, ariaLabel, disabled = false }) {
  const [open, setOpen] = useState(false);
  const [rect, setRect] = useState(null);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const updateRect = () => {
      if (triggerRef.current) setRect(triggerRef.current.getBoundingClientRect());
    };
    updateRect();
    window.addEventListener("scroll", updateRect, true);
    window.addEventListener("resize", updateRect);
    return () => {
      window.removeEventListener("scroll", updateRect, true);
      window.removeEventListener("resize", updateRect);
    };
  }, [open]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        triggerRef.current && !triggerRef.current.contains(e.target) &&
        panelRef.current && !panelRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selectedLabel = options.find((o) => o.value === value)?.label;

  return (
    <div className="custom-select" ref={triggerRef}>
      <button
        type="button"
        className={`custom-select__trigger glass-input ${open ? "is-open" : ""} ${disabled ? "is-disabled" : ""}`}
        onClick={() => !disabled && setOpen((v) => !v)}
        disabled={disabled}
        aria-label={ariaLabel || placeholder}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className={selectedLabel ? "" : "custom-select__placeholder"}>
          {selectedLabel || placeholder}
        </span>
        <ChevronDown size={16} className="custom-select__chevron" />
      </button>
      {open && rect &&
        createPortal(
          <div
            ref={panelRef}
            className="custom-select__panel"
            role="listbox"
            style={{
              position: "fixed",
              top: rect.bottom + 6,
              left: rect.left,
              width: rect.width,
              right: "auto",
              zIndex: 3000,
            }}
          >
            {options.length === 0 && <div className="custom-select__empty">No options available</div>}
            {options.map((opt) => (
              <div
                key={opt.value}
                role="option"
                aria-selected={opt.value === value}
                className={`custom-select__option ${opt.value === value ? "is-selected" : ""}`}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
              >
                {opt.label}
              </div>
            ))}
          </div>,
          document.body
        )}
    </div>
  );
}
