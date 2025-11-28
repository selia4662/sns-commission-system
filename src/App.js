// App.js
import React, { useState, useMemo, useEffect, useRef } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "./firebase";
import Login from "./Login";
import dayjs from "dayjs";

/* ---------- HELPERS ---------- */
const fmt = (v) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(Number(v || 0));

const today = () => dayjs().format("YYYY-MM-DD");
const daysBetween = (a, b) => Math.abs(dayjs(a).diff(dayjs(b), "day"));
const uid = () => Math.random().toString(36).slice(2, 10);

/* ---------- UI Helpers ---------- */
const primaryButton = {
  background: "#0b63ff",
  color: "white",
  padding: "8px 12px",
  borderRadius: 8,
  border: "none",
  cursor: "pointer",
  marginRight: 8,
};

const secondaryButton = {
  background: "#eef3ff",
  color: "#0b63ff",
  padding: "8px 12px",
  borderRadius: 8,
  border: "1px solid #c5d4ff",
  cursor: "pointer",
  marginRight: 8,
};

const th = { textAlign: "left", padding: 8, borderBottom: "1px solid #e4ecff", fontSize: 13 };
const td = { padding: 8, borderBottom: "1px solid #f3f6ff", fontSize: 13 };
const labelStyle = { display: "flex", flexDirection: "column", fontSize: 12, gap: 4 };

/* ---------- Currency Input Component ---------- */
function CurrencyInput({ label, value, onChange }) {
  const [display, setDisplay] = useState("");
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (focused) return;
    if (!value) setDisplay("");
    else setDisplay(fmt(value));
  }, [value, focused]);

  return (
    <label style={labelStyle}>
      {label}
      <input
        value={display}
        onFocus={() => {
          setFocused(true);
          setDisplay((d) => d.replace(/[^0-9.-]/g, ""));
        }}
        onBlur={() => {
          setFocused(false);
          const num = Number(display.replace(/[^0-9.-]/g, "")) || 0;
          onChange(num);
          setDisplay(num ? fmt(num) : "");
        }}
        onChange={(e) => setDisplay(e.target.value)}
        style={{ padding: 6, borderRadius: 6, border: "1px solid #ccd5ff" }}
      />
    </label>
  );
}

/* ---------- MAIN APP ---------- */
export default function App() {
  const [tab, setTab] = useState("dashboard");
  const [user, setUser] = useState(null);

  // Firebase auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setUser(u));
    return () => unsub();
  }, []);

  if (!user) return <Login />; // Not logged in → show login screen

  /* ---------- Stored Data ---------- */
  const loadState = (key, fallback) => {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  };

  const [master, setMaster] = useState(() =>
    loadState("sns_master", {
      lenders: ["SNS HOME LOANS"],
      los: ["Scott Elia"],
      loas: ["Assistant"],
      jlos: ["JLO"],
      processors: ["Processor 1"],
    })
  );

  const [entries, setEntries] = useState(() => loadState("sns_entries", []));
  const [companyPaid, setCompanyPaid] = useState(() =>
    loadState("sns_company_paid", [])
  );

  const [editingId, setEditingId] = useState(null);
  const editingEntry = useMemo(
    () => entries.find((e) => e.id === editingId) || null,
    [entries, editingId]
  );

  // Save changes to storage
  useEffect(() => {
    window.localStorage.setItem("sns_master", JSON.stringify(master));
  }, [master]);

  useEffect(() => {
    window.localStorage.setItem("sns_entries", JSON.stringify(entries));
  }, [entries]);

  useEffect(() => {
    window.localStorage.setItem("sns_company_paid", JSON.stringify(companyPaid));
  }, [companyPaid]);

  /* ---------- Calculations ---------- */
  const dashboardTotals = useMemo(
    () =>
      entries.reduce(
        (acc, e) => {
          acc.netChecks += e.netCheck || 0;
          acc.lo += e.loComp || 0;
          acc.jlo += e.jloComp || 0;
          acc.loa += e.loaComp || 0;
          acc.processor += e.processorComp || 0;
          acc.companyNet += e.netToSNS || 0;
          return acc;
        },
        { netChecks: 0, lo: 0, jlo: 0, loa: 0, processor: 0, companyNet: 0 }
      ),
    [entries]
  );

  /* ---------- Save Entry ---------- */
  function saveEntry(form) {
    const loanAmt = Number(form.loanAmount || 0);
    const total = Number(form.totalCheck || 0);
    const app = Number(form.appraisalFee || 0);
    const cr = Number(form.creditFee || 0);
    const voe = Number(form.voeFee || 0);
    const proc = Number(form.processorComp || 0);
    const loaDollars = Number(form.loaComp || 0);
    const loPct = Number(form.loCompPercent || 0);
    const jloBps = Number(form.jloCompBps || 0);

    const netCheck = total - app - cr - voe;
    const loBase = (loPct / 100) * netCheck;
    const threshold = 0.025 * loanAmt;
    const loExcess = netCheck > threshold ? netCheck - threshold : 0;
    const loComp = loBase + loExcess;
    const jloComp = (jloBps / 10000) * loanAmt;
    const omIncome = 0.001 * loanAmt;
    const loGross = loComp - loaDollars - jloComp;
    const netToSNS = netCheck - loComp - omIncome - proc;

    const updated = {
      ...form,
      id: form.id || uid(),
      loanAmount: loanAmt,
      totalCheck: total,
      netCheck,
      loBase,
      loExcess,
      loComp,
      jloComp,
      omIncome,
      loGross,
      netToSNS,
    };

    setEntries((prev) =>
      form.id ? prev.map((e) => (e.id === form.id ? updated : e)) : [...prev, updated]
    );

    setEditingId(null);
    setTab("dashboard");
  }

  function deleteEntry(id) {
    if (window.confirm("Delete this entry?")) {
      setEntries((prev) => prev.filter((e) => e.id !== id));
    }
  }

  /* ---------- UI ---------- */
  return (
    <div style={{ background: "#eef3ff", minHeight: "100vh" }}>
      {/* Header */}
      <header
        style={{
          background: "white",
          padding: 14,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          boxShadow: "0 2px 6px rgba(0,0,0,0.05)",
          marginBottom: 20,
        }}
      >
        <div>
          <h2 style={{ margin: 0 }}>SNS Commission Calculator</h2>
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <button
            style={secondaryButton}
            onClick={() => {
              signOut(auth);
            }}
          >
            Sign Out
          </button>
        </div>
      </header>

      {/* Navigation */}
      <nav style={{ display: "flex", gap: 8, marginLeft: 20, marginBottom: 15 }}>
        <button style={tab === "dashboard" ? primaryButton : secondaryButton} onClick={() => setTab("dashboard")}>
          Dashboard
        </button>
        <button
          style={tab === "entry" ? primaryButton : secondaryButton}
          onClick={() => {
            setEditingId(null);
            setTab("entry");
          }}
        >
          Add Entry
        </button>
        <button style={tab === "reports" ? primaryButton : secondaryButton} onClick={() => setTab("reports")}>
          Reports
        </button>
        <button style={tab === "settings" ? primaryButton : secondaryButton} onClick={() => setTab("settings")}>
          Settings
        </button>
      </nav>

      <div style={{ padding: 20 }}>
        {tab === "dashboard" && (
          <Dashboard
            entries={entries}
            totals={dashboardTotals}
            onEdit={(id) => {
              setEditingId(id);
              setTab("entry");
            }}
            onDelete={deleteEntry}
          />
        )}

        {tab === "entry" && (
          <EntryForm
            master={master}
            onSave={saveEntry}
            editingEntry={editingEntry}
            onCancel={() => {
              setEditingId(null);
              setTab("dashboard");
            }}
          />
        )}

        {tab === "reports" && <Reports rows={entries} />}

        {tab === "settings" && (
          <Settings master={master} setMaster={setMaster} />
        )}
      </div>
    </div>
  );
}

/* ---------- DASHBOARD ---------- */
function Dashboard({ entries, totals, onEdit, onDelete }) {
  return (
    <div>
      <h3>All Entries</h3>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead style={{ background: "#f8fbff" }}>
          <tr>
            <th style={th}>Loan #</th>
            <th style={th}>Borrower</th>
            <th style={th}>Net Check</th>
            <th style={th}>LO Gross</th>
            <th style={th}>Net to SNS</th>
            <th style={th}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => (
            <tr key={e.id}>
              <td style={td}>{e.loanNumber}</td>
              <td style={td}>{e.borrower}</td>
              <td style={td}>{fmt(e.netCheck)}</td>
              <td style={td}>{fmt(e.loGross)}</td>
              <td style={td}>{fmt(e.netToSNS)}</td>
              <td style={td}>
                <button style={secondaryButton} onClick={() => onEdit(e.id)}>
                  Edit
                </button>
                <button style={secondaryButton} onClick={() => onDelete(e.id)}>
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- ENTRY FORM ---------- */
function EntryForm({ master, onSave, editingEntry, onCancel }) {
  const blankForm = {
    id: null,
    loanNumber: "",
    borrower: "",
    lender: master.lenders[0] || "",
    loanOfficer: master.los[0] || "",
    loaName: master.loas[0] || "",
    jloName: master.jlos[0] || "",
    processorName: master.processors[0] || "",
    loanAmount: 0,
    totalCheck: 0,
    appraisalFee: 0,
    creditFee: 0,
    voeFee: 0,
    loCompPercent: 20,
    jloCompBps: 10,
    loaComp: 50,
    processorComp: 50,
    fundingDate: today(),
    checkDate: today(),
    payPeriod: "1-15",
  };

  const [form, setForm] = useState(editingEntry || blankForm);

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const preview = useMemo(() => {
    const loanAmt = Number(form.loanAmount || 0);
    const total = Number(form.totalCheck || 0);
    const app = Number(form.appraisalFee || 0);
    const cr = Number(form.creditFee || 0);
    const voe = Number(form.voeFee || 0);

    const netCheck = total - app - cr - voe;
    const loBase = (form.loCompPercent / 100) * netCheck;
    const threshold = 0.025 * loanAmt;
    const loExcess = netCheck > threshold ? netCheck - threshold : 0;
    const loComp = loBase + loExcess;
    const jloComp = (form.jloCompBps / 10000) * loanAmt;
    const omIncome = 0.001 * loanAmt;
    const loGross = loComp - form.loaComp - jloComp;
    const netToSNS = netCheck - loComp - omIncome - form.processorComp;

    return { netCheck, loBase, loExcess, loComp, jloComp, loGross, netToSNS };
  }, [form]);

  function handleSubmit(e) {
    e.preventDefault();
    onSave(form);
  }

  return (
    <form onSubmit={handleSubmit}>
      <h3>{form.id ? "Edit Entry" : "Add Entry"}</h3>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          gap: 10,
          marginBottom: 15,
        }}
      >
        <label style={labelStyle}>
          Loan #
          <input
            value={form.loanNumber}
            onChange={(e) => setField("loanNumber", e.target.value)}
            style={{ padding: 6 }}
          />
        </label>

        <label style={labelStyle}>
          Borrower
          <input
            value={form.borrower}
            onChange={(e) => setField("borrower", e.target.value)}
            style={{ padding: 6 }}
          />
        </label>

        <label style={labelStyle}>
          Lender
          <select
            value={form.lender}
            onChange={(e) => setField("lender", e.target.value)}
            style={{ padding: 6 }}
          >
            {master.lenders.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>

        <label style={labelStyle}>
          LO
          <select
            value={form.loanOfficer}
            onChange={(e) => setField("loanOfficer", e.target.value)}
            style={{ padding: 6 }}
          >
            {master.los.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>

        <CurrencyInput
          label="Loan Amount"
          value={form.loanAmount}
          onChange={(num) => setField("loanAmount", num)}
        />

        <CurrencyInput
          label="Total Check"
          value={form.totalCheck}
          onChange={(num) => setField("totalCheck", num)}
        />

        <CurrencyInput
          label="Appraisal Fee"
          value={form.appraisalFee}
          onChange={(num) => setField("appraisalFee", num)}
        />

        <CurrencyInput
          label="Credit Report Fee"
          value={form.creditFee}
          onChange={(num) => setField("creditFee", num)}
        />

        <CurrencyInput
          label="VOE Fee"
          value={form.voeFee}
          onChange={(num) => setField("voeFee", num)}
        />

        <label style={labelStyle}>
          LO % of Net
          <input
            type="number"
            value={form.loCompPercent}
            onChange={(e) => setField("loCompPercent", Number(e.target.value))}
            style={{ padding: 6 }}
          />
        </label>

        <label style={labelStyle}>
          JLO (bps)
          <input
            type="number"
            value={form.jloCompBps}
            onChange={(e) => setField("jloCompBps", Number(e.target.value))}
            style={{ padding: 6 }}
          />
        </label>

        <CurrencyInput
          label="LOA Comp ($)"
          value={form.loaComp}
          onChange={(num) => setField("loaComp", num)}
        />

        <CurrencyInput
          label="Processor Fee (SNS)"
          value={form.processorComp}
          onChange={(num) => setField("processorComp", num)}
        />
      </div>

      <div
        style={{
          background: "#f7f9ff",
          padding: 10,
          borderRadius: 8,
          marginBottom: 12,
        }}
      >
        <div>Net Check: {fmt(preview.netCheck)}</div>
        <div>LO Base: {fmt(preview.loBase)}</div>
        <div>LO Excess: {fmt(preview.loExcess)}</div>
        <div>LO Total: {fmt(preview.loComp)}</div>
        <div>JLO: {fmt(preview.jloComp)}</div>
        <div>LO Gross: {fmt(preview.loGross)}</div>
        <div>Net to SNS: {fmt(preview.netToSNS)}</div>
      </div>

      <button type="submit" style={primaryButton}>
        Save
      </button>
      <button type="button" style={secondaryButton} onClick={onCancel}>
        Cancel
      </button>
    </form>
  );
}

/* ---------- REPORTS ---------- */
function Reports({ rows }) {
  return (
    <div>
      <h3>Reports (View Only)</h3>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead style={{ background: "#f8fbff" }}>
          <tr>
            <th style={th}>Loan #</th>
            <th style={th}>Borrower</th>
            <th style={th}>Net Check</th>
            <th style={th}>LO Comp</th>
            <th style={th}>JLO</th>
            <th style={th}>LOA</th>
            <th style={th}>Processor</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((e) => (
            <tr key={e.id}>
              <td style={td}>{e.loanNumber}</td>
              <td style={td}>{e.borrower}</td>
              <td style={td}>{fmt(e.netCheck)}</td>
              <td style={td}>{fmt(e.loComp)}</td>
              <td style={td}>{fmt(e.jloComp)}</td>
              <td style={td}>{fmt(e.loaComp)}</td>
              <td style={td}>{fmt(e.processorComp)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- SETTINGS ---------- */
function Settings({ master, setMaster }) {
  const sections = [
    ["lenders", "Lenders"],
    ["los", "Loan Officers"],
    ["loas", "LOAs"],
    ["jlos", "JLOs"],
    ["processors", "Processors"],
  ];

  function addToList(key) {
    const name = window.prompt(`New ${key} name:`);
    if (!name) return;
    setMaster((prev) => ({ ...prev, [key]: [...prev[key], name] }));
  }

  function removeFromList(key) {
    const name = window.prompt(`Exact ${key} name to remove:`);
    if (!name) return;
    setMaster((prev) => ({
      ...prev,
      [key]: prev[key].filter((x) => x !== name),
    }));
  }

  return (
    <div>
      <h3>Settings</h3>
      {sections.map(([key, label]) => (
        <div key={key} style={{ marginBottom: 12 }}>
          <strong>{label}</strong>
          <div>{master[key].join(", ")}</div>
          <button style={secondaryButton} onClick={() => addToList(key)}>
            Add
          </button>
          <button style={secondaryButton} onClick={() => removeFromList(key)}>
            Remove
          </button>
        </div>
      ))}
    </div>
  );
}
