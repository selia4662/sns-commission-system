// src/components/CurrencyInput.js
import React, { useState, useEffect, useRef } from "react";
import { fmt, labelStyle } from "./helpers";

export default function CurrencyInput({ label, value, onChange }) {
  const [display, setDisplay] = useState("");
  const [focused, setFocused] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (focused) return;
    if (value === null || value === undefined || Number(value) === 0) {
      setDisplay("");
    } else {
      setDisplay(fmt(value));
    }
  }, [value, focused]);

  const handleFocus = () => {
    setFocused(true);
    setDisplay((prev) => prev.replace(/[^0-9.-]/g, ""));
  };

  const handleBlur = () => {
    setFocused(false);
    const num = Number(display.replace(/[^0-9.-]/g, "")) || 0;
    onChange(num);
    if (num === 0) {
      setDisplay("");
    } else {
      setDisplay(fmt(num));
    }
  };

  const handleChange = (e) => {
    setDisplay(e.target.value);
  };

  return (
    <label style={labelStyle}>
      {label}
      <input
        ref={inputRef}
        value={display}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onChange={handleChange}
        style={{
          padding: 6,
          borderRadius: 6,
          border: "1px solid #ccd5ff",
          fontSize: 13,
        }}
      />
    </label>
  );
}
