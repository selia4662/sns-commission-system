// src/components/helpers.js
import dayjs from "dayjs";

export const fmt = (v) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(Number(v || 0));

export const today = () => dayjs().format("YYYY-MM-DD");

export const daysBetween = (a, b) =>
  Math.abs(dayjs(a).diff(dayjs(b), "day"));

export const uid = () => Math.random().toString(36).slice(2, 9);

export const primaryButtonStyle = {
  background: "#0b63ff",
  color: "white",
  padding: "8px 12px",
  borderRadius: 8,
  border: "none",
  cursor: "pointer",
  marginRight: 8,
  fontSize: 13,
};

export const secondaryButtonStyle = {
  background: "#eef3ff",
  color: "#0b63ff",
  padding: "8px 12px",
  borderRadius: 8,
  border: "1px solid #c5d4ff",
  cursor: "pointer",
  marginRight: 8,
  fontSize: 13,
};

export const labelStyle = {
  display: "flex",
  flexDirection: "column",
  fontSize: 12,
  gap: 4,
};
