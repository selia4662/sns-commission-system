// src/App.js
import React, { useState, useMemo, useEffect, useRef } from "react";
import dayjs from "dayjs";

/* ---------- Helpers ---------- */

const fmt = (v) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(Number(v || 0));

const today = () => dayjs().format("YYYY-MM-DD");
const daysBetween = (a, b) => Math.abs(dayjs(a).diff(dayjs(b), "day"));
const uid = () => Math.random().toString(36).slice(2, 9);

/* ---------- Styles ---------- */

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

const th = {
  textAlign: "left",
  padding: 8,
  borderBottom: "1px solid #e4ecff",
  fontSize: 13,
};

const td = {
  padding: 8,
  borderBottom: "1px solid #f3f6ff",
  fontSize: 13,
};

const labelStyle = {
  display: "flex",
  flexDirection: "column",
  fontSize: 12,
  gap: 4,
};

/* ---------- Currency Input ---------- */

function CurrencyInput({ label, value, onChange }) {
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
        style={{ padding: 6, borderRadius: 6, border: "1px solid #ccd5ff" }}
      />
    </label>
  );
}

/* ---------- Main App ---------- */

export default function App() {
  const [tab, setTab] = useState("dashboard");

  // load from localStorage with fallback
  function loadState(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed || fallback;
    } catch {
      return fallback;
    }
  }

  // Master lists
  const [master, setMaster] = useState(() =>
    loadState("sns_master", {
      lenders: ["SNS HOME LOANS"],
      los: ["Scott Elia"],
      loas: ["Assistant"],
      jlos: ["JLO1"],
      processors: ["Processor 1"],
    })
  );

  // Entries (each loan / commission record)
  const [entries, setEntries] = useState(() =>
    loadState("sns_entries", [])
  );

  // Company-paid fees
  const [companyPaid, setCompanyPaid] = useState(() =>
    loadState("sns_company_paid", [])
  );

  // Which entry we are editing (by id)
  const [editingId, setEditingId] = useState(null);

  // Report filters
  const [reportFilter, setReportFilter] = useState({
    role: "all",
    name: "",
    period: "all",
  });
  const [showTotals, setShowTotals] = useState(false);

  // For Import / Export
  const fileInputRef = useRef(null);

  const editingEntry = useMemo(
    () => entries.find((e) => e.id === editingId) || null,
    [entries, editingId]
  );

  // Dashboard summary totals
  const dashboardTotals = useMemo(
    () =>
      entries.reduce(
        (acc, e) => {
          acc.netChecks += Number(e.netCheck || 0);
          acc.lo += Number(e.loComp || 0);
          acc.jlo += Number(e.jloComp || 0);
          acc.loa += Number(e.loaComp || 0);
          acc.processor += Number(e.processorComp || 0);
          acc.companyNet += Number(e.netToSNS || 0);
          return acc;
        },
        {
          netChecks: 0,
          lo: 0,
          jlo: 0,
          loa: 0,
          processor: 0,
          companyNet: 0,
        }
      ),
    [entries]
  );

  // Company-paid outstanding > 60 days
  const outstandingCompanyPaid = useMemo(
    () =>
      companyPaid.filter(
        (c) => !c.invoiced && daysBetween(c.date || today(), today()) >= 60
      ),
    [companyPaid]
  );

  /* ---------- Persist to localStorage ---------- */

  useEffect(() => {
    try {
      window.localStorage.setItem("sns_master", JSON.stringify(master));
    } catch {}
  }, [master]);

  useEffect(() => {
    try {
      window.localStorage.setItem("sns_entries", JSON.stringify(entries));
    } catch {}
  }, [entries]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        "sns_company_paid",
        JSON.stringify(companyPaid)
      );
    } catch {}
  }, [companyPaid]);

  /* ---------- Export / Import ---------- */

  function handleExportData() {
    const data = {
      master,
      entries,
      companyPaid,
      exportedAt: today(),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sns-commission-backup.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function handleImportClick() {
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
      fileInputRef.current.click();
    }
  }

  function handleImportFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!data.entries || !data.master || !data.companyPaid) {
          alert("Invalid backup file.");
          return;
        }
        if (
          !window.confirm(
            "Importing will replace current data with the backup. Continue?"
          )
        ) {
          return;
        }
        setMaster(data.master);
        setEntries(data.entries);
        setCompanyPaid(data.companyPaid);
        alert("Backup imported successfully.");
      } catch (err) {
        alert("Could not read backup file.");
      }
    };
    reader.readAsText(file);
  }

  /* ---------- Save / Update Entry ---------- */

  function saveEntry(formValues) {
    const {
      id,
      loanNumber,
      borrower,
      lender,
      loanOfficer,
      loaName,
      jloName,
      processorName,
      loanAmount,
      totalCheck,
      appraisalFee,
      creditFee,
      voeFee,
      loCompPercent,
      jloCompBps,
      loaComp,
      processorComp,
      fundingDate,
      checkDate,
      payPeriod,
    } = formValues;

    const loanAmt = Number(loanAmount || 0);
    const total = Number(totalCheck || 0);
    const app = Number(appraisalFee || 0);
    const cr = Number(creditFee || 0);
    const voe = Number(voeFee || 0);
    const proc = Number(processorComp || 0);
    const loaDollars = Number(loaComp || 0);
    const loPct = Number(loCompPercent || 0);
    const jloBps = Number(jloCompBps || 0);

    const netCheck = total - app - cr - voe;

    // LO base comp = % of net check
    const loBase = (loPct / 100) * netCheck;

    // Excess rule: if net check > 2.5% of loan amount, extra goes to LO
    const threshold = 0.025 * loanAmt;
    const loExcess = netCheck > threshold ? netCheck - threshold : 0;
    const loComp = loBase + loExcess;

    // JLO comp in bps of loan amount
    const jloComp = (jloBps / 10000) * loanAmt;

    // OM income fixed at 10 bps of loan amount
    const omIncome = 0.001 * loanAmt;

    // LO gross = LO comp - LOA - JLO (processor NOT deducted from LO)
    const loGross = loComp - loaDollars - jloComp;

    // Net to SNS = Net check - LO comp - OM - Processor
    const netToSNS = netCheck - loComp - omIncome - proc;

    const record = {
      id: id || uid(),
      loanNumber,
      borrower,
      lender,
      loanOfficer,
      loaName,
      jloName,
      processorName,
      loanAmount: loanAmt,
      totalCheck: total,
      appraisalFee: app,
      creditFee: cr,
      voeFee: voe,
      loCompPercent: loPct,
      jloCompBps: jloBps,
      loaComp: loaDollars,
      processorComp: proc,
      fundingDate,
      checkDate,
      payPeriod,
      netCheck,
      loBase,
      loExcess,
      loComp,
      jloComp,
      omIncome,
      loGross,
      netToSNS,
    };

    if (id) {
      setEntries((prev) => prev.map((e) => (e.id === id ? record : e)));
      alert("Entry updated.");
    } else {
      setEntries((prev) => [...prev, record]);
      alert("Entry added.");
    }
    setEditingId(null);
    setTab("dashboard");
  }

  function deleteEntry(id) {
    if (!window.confirm("Are you sure you want to delete this entry?")) return;
    setEntries((prev) => prev.filter((e) => e.id !== id));
  }

  /* ---------- Reports Filtering ---------- */

  const reportRows = useMemo(
    () =>
      entries.filter((e) => {
        if (reportFilter.role !== "all" && reportFilter.name) {
          if (reportFilter.role === "lo" && e.loanOfficer !== reportFilter.name)
            return false;
          if (reportFilter.role === "loa" && e.loaName !== reportFilter.name)
            return false;
          if (reportFilter.role === "jlo" && e.jloName !== reportFilter.name)
            return false;
        }
        if (reportFilter.period !== "all") {
          if (e.payPeriod !== reportFilter.period) return false;
        }
        return true;
      }),
    [entries, reportFilter]
  );

  const reportTotals = useMemo(
    () =>
      reportRows.reduce(
        (acc, e) => {
          acc.lo += Number(e.loComp || 0);
          acc.jlo += Number(e.jloComp || 0);
          acc.loa += Number(e.loaComp || 0);
          acc.processor += Number(e.processorComp || 0);
          acc.net += Number(e.netCheck || 0);
          return acc;
        },
        { lo: 0, jlo: 0, loa: 0, processor: 0, net: 0 }
      ),
    [reportRows]
  );

  /* ---------- Company Paid ---------- */

  function addCompanyPaid(fee) {
    setCompanyPaid((prev) => [...prev, { ...fee, id: uid(), invoiced: false }]);
  }

  function markCompanyPaidInvoiced(id) {
    setCompanyPaid((prev) =>
      prev.map((f) => (f.id === id ? { ...f, invoiced: true } : f))
    );
  }

  /* ---------- Settings List Helpers ---------- */

  function addToList(key) {
    const name = window.prompt(`Add new ${key} name:`);
    if (!name) return;
    setMaster((prev) => ({ ...prev, [key]: [...prev[key], name] }));
  }

  function removeFromList(key) {
    const name = window.prompt(`Type exact ${key} name to remove:`);
    if (!name) return;
    setMaster((prev) => ({
      ...prev,
      [key]: prev[key].filter((x) => x !== name),
    }));
  }

  /* ---------- Render ---------- */

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f3f6ff",
        fontFamily: "Inter, Arial, sans-serif",
      }}
    >
      {/* Header */}
      <header
        style={{
          background: "white",
          padding: "14px 20px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          boxShadow: "0 2px 6px rgba(10,20,40,0.05)",
          marginBottom: 18,
        }}
      >
        <div>
          <h2 style={{ margin: 0 }}>SNS Commission Calculator</h2>
          <div style={{ fontSize: 12, color: "#667" }}>
            Runs locally – data stays on your computer
          </div>
        </div>
        <nav style={{ display: "flex", gap: 8 }}>
          <button
            style={tab === "dashboard" ? primaryButton : secondaryButton}
            onClick={() => setTab("dashboard")}
          >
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
          <button
            style={tab === "reports" ? primaryButton : secondaryButton}
            onClick={() => setTab("reports")}
          >
            Reports
          </button>
          <button
            style={tab === "company" ? primaryButton : secondaryButton}
            onClick={() => setTab("company")}
          >
            Company Paid
          </button>
          <button
            style={tab === "settings" ? primaryButton : secondaryButton}
            onClick={() => setTab("settings")}
          >
            Settings
          </button>
        </nav>
      </header>

      {/* Hidden import file input */}
      <input
        type="file"
        accept="application/json"
        ref={fileInputRef}
        style={{ display: "none" }}
        onChange={handleImportFile}
      />

      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "0 16px 24px" }}>
        {tab === "dashboard" && (
          <Dashboard
            entries={entries}
            totals={dashboardTotals}
            onEdit={(id) => {
              setEditingId(id);
              setTab("entry");
            }}
            onDelete={deleteEntry}
            goAddEntry={() => {
              setEditingId(null);
              setTab("entry");
            }}
            onExport={handleExportData}
            onImport={handleImportClick}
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

        {tab === "reports" && (
          <Reports
            master={master}
            rows={reportRows}
            totals={reportTotals}
            filter={reportFilter}
            setFilter={setReportFilter}
            showTotals={showTotals}
            setShowTotals={setShowTotals}
          />
        )}

        {tab === "company" && (
          <CompanyPaid
            master={master}
            addCompanyPaid={addCompanyPaid}
            outstanding={outstandingCompanyPaid}
            allFees={companyPaid}
            markInvoiced={markCompanyPaidInvoiced}
          />
        )}

        {tab === "settings" && (
          <Settings
            master={master}
            addToList={addToList}
            removeFromList={removeFromList}
          />
        )}
      </div>
    </div>
  );
}

/* ---------- Dashboard ---------- */

function Dashboard({
  entries,
  totals,
  onEdit,
  onDelete,
  goAddEntry,
  onExport,
  onImport,
}) {
  const [expandedId, setExpandedId] = useState(null);

  const toggleDetails = (id) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <div style={{ marginBottom: 20 }}>
      <div style={{ display: "flex", gap: 12, marginBottom: 12, flexWrap: "wrap" }}>
        <StatCard label="Total Net Checks" value={fmt(totals.netChecks)} />
        <StatCard label="Total LO Paid" value={fmt(totals.lo)} />
        <StatCard label="Total JLO Paid" value={fmt(totals.jlo)} />
        <StatCard label="Total LOA Paid" value={fmt(totals.loa)} />
        <StatCard label="Total Processor Paid" value={fmt(totals.processor)} />
        <StatCard label="Net to SNS" value={fmt(totals.companyNet)} />
      </div>

      <div
        style={{
          background: "white",
          borderRadius: 10,
          padding: 12,
          boxShadow: "0 4px 10px rgba(12,20,40,0.05)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 8,
            flexWrap: "wrap",
            gap: 8,
          }}
        >
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <h3 style={{ margin: 0 }}>All Entries (Ledger)</h3>
          </div>
          <div>
            <button style={secondaryButton} onClick={onExport}>
              Export Data
            </button>
            <button style={secondaryButton} onClick={onImport}>
              Import Data
            </button>
            <button style={primaryButton} onClick={goAddEntry}>
              + Add Entry
            </button>
          </div>
        </div>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead style={{ background: "#f8fbff" }}>
            <tr>
              <th style={th}>Loan #</th>
              <th style={th}>Borrower</th>
              <th style={th}>LO</th>
              <th style={th}>Net Check</th>
              <th style={th}>LO Comp</th>
              <th style={th}>LO Gross</th>
              <th style={th}>Net to SNS</th>
              <th style={th}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {entries.length === 0 && (
              <tr>
                <td style={td} colSpan={8}>
                  No entries yet. Use “Add Entry” to create one.
                </td>
              </tr>
            )}
            {entries.map((e) => (
              <React.Fragment key={e.id}>
                <tr>
                  <td style={td}>{e.loanNumber}</td>
                  <td style={td}>{e.borrower}</td>
                  <td style={td}>{e.loanOfficer}</td>
                  <td style={td}>{fmt(e.netCheck)}</td>
                  <td style={td}>{fmt(e.loComp)}</td>
                  <td style={td}>{fmt(e.loGross)}</td>
                  <td style={td}>{fmt(e.netToSNS)}</td>
                  <td style={td}>
                    <button
                      style={{ ...secondaryButton, marginRight: 4 }}
                      onClick={() => toggleDetails(e.id)}
                    >
                      {expandedId === e.id ? "Hide Details ▲" : "Details ▼"}
                    </button>
                    <button
                      style={{ ...secondaryButton, marginRight: 4 }}
                      onClick={() => onEdit(e.id)}
                    >
                      Edit
                    </button>
                    <button style={secondaryButton} onClick={() => onDelete(e.id)}>
                      Delete
                    </button>
                  </td>
                </tr>
                {expandedId === e.id && (
                  <tr>
                    <td style={td} colSpan={8}>
                      <ExpandedDetails entry={e} />
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ExpandedDetails({ entry }) {
  return (
    <div
      style={{
        background: "#f7f9ff",
        borderRadius: 8,
        padding: 10,
        fontSize: 13,
      }}
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: 8,
        }}
      >
        <Detail label="Lender" value={entry.lender} />
        <Detail label="Loan Officer" value={entry.loanOfficer} />
        <Detail label="LOA" value={entry.loaName} />
        <Detail label="JLO" value={entry.jloName} />
        <Detail label="Processor" value={entry.processorName} />
        <Detail label="Loan Amount" value={fmt(entry.loanAmount)} />
        <Detail label="Total Check" value={fmt(entry.totalCheck)} />
        <Detail label="Appraisal Fee" value={fmt(entry.appraisalFee)} />
        <Detail label="Credit Report Fee" value={fmt(entry.creditFee)} />
        <Detail label="VOE Fee" value={fmt(entry.voeFee)} />
        <Detail label="LO % of Net" value={`${entry.loCompPercent || 0}%`} />
        <Detail label="JLO bps of Loan" value={`${entry.jloCompBps || 0} bps`} />
        <Detail label="LOA Comp" value={fmt(entry.loaComp)} />
        <Detail label="Processor Fee (Company)" value={fmt(entry.processorComp)} />
        <Detail label="Funding Date" value={entry.fundingDate} />
        <Detail label="Check Date" value={entry.checkDate} />
        <Detail label="Pay Period" value={entry.payPeriod} />
        <Detail label="Net Check" value={fmt(entry.netCheck)} />
        <Detail label="LO Base Comp" value={fmt(entry.loBase)} />
        <Detail label="LO Excess >2.5%" value={fmt(entry.loExcess)} />
        <Detail label="LO Total Comp" value={fmt(entry.loComp)} />
        <Detail label="JLO Comp" value={fmt(entry.jloComp)} />
        <Detail label="OM Income (10 bps)" value={fmt(entry.omIncome)} />
        <Detail label="LO Gross" value={fmt(entry.loGross)} />
        <Detail label="Net to SNS" value={fmt(entry.netToSNS)} />
      </div>
    </div>
  );
}

function Detail({ label, value }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: "#667" }}>{label}</div>
      <div style={{ fontWeight: 500 }}>{value}</div>
    </div>
  );
}

function StatCard({ label, value }) {
  return (
    <div
      style={{
        background: "white",
        padding: 10,
        borderRadius: 10,
        minWidth: 170,
        boxShadow: "0 2px 6px rgba(12,20,40,0.06)",
      }}
    >
      <div style={{ fontSize: 12, color: "#667" }}>{label}</div>
      <div style={{ fontWeight: 600, fontSize: 18 }}>{value}</div>
    </div>
  );
}

/* ---------- Entry Form ---------- */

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

  const [form, setForm] = useState(
    editingEntry ? { ...blankForm, ...editingEntry } : blankForm
  );

  useEffect(() => {
    if (editingEntry) {
      setForm({ ...blankForm, ...editingEntry });
    } else {
      setForm(blankForm);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingEntry, master.lenders, master.los, master.loas, master.jlos, master.processors]);

  const setField = (k, v) => {
    setForm((prev) => ({ ...prev, [k]: v }));
  };

  const preview = useMemo(() => {
    const loanAmt = Number(form.loanAmount || 0);
    const total = Number(form.totalCheck || 0);
    const app = Number(form.appraisalFee || 0);
    const cr = Number(form.creditFee || 0);
    const voe = Number(form.voeFee || 0);
    const netCheck = total - app - cr - voe;
    const loPct = Number(form.loCompPercent || 0);
    const jloBps = Number(form.jloCompBps || 0);
    const loaDollars = Number(form.loaComp || 0);
    const proc = Number(form.processorComp || 0);

    const loBase = (loPct / 100) * netCheck;
    const threshold = 0.025 * loanAmt;
    const loExcess = netCheck > threshold ? netCheck - threshold : 0;
    const loComp = loBase + loExcess;
    const jloComp = (jloBps / 10000) * loanAmt;
    const omIncome = 0.001 * loanAmt;
    const loGross = loComp - loaDollars - jloComp;
    const netToSNS = netCheck - loComp - omIncome - proc;

    return {
      loanAmt,
      total,
      netCheck,
      loBase,
      loExcess,
      loComp,
      jloComp,
      omIncome,
      loaDollars,
      proc,
      loGross,
      netToSNS,
    };
  }, [form]);

  function handleSubmit(e) {
    e.preventDefault();
    if (!form.loanNumber) {
      alert("Loan number is required.");
      return;
    }
    if (!form.loanOfficer) {
      alert("Loan officer is required.");
      return;
    }
    onSave(form);
  }

  return (
    <div
      style={{
        background: "white",
        borderRadius: 10,
        padding: 14,
        boxShadow: "0 4px 10px rgba(12,20,40,0.04)",
      }}
    >
      <h3 style={{ marginTop: 0 }}>{form.id ? "Edit Entry" : "Add New Entry"}</h3>
      <form onSubmit={handleSubmit}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
            gap: 10,
            marginBottom: 12,
          }}
        >
          <label style={labelStyle}>
            Loan #
            <input
              value={form.loanNumber}
              onChange={(e) => setField("loanNumber", e.target.value)}
              style={{ padding: 6, borderRadius: 6, border: "1px solid #ccd5ff" }}
            />
          </label>
          <label style={labelStyle}>
            Borrower
            <input
              value={form.borrower}
              onChange={(e) => setField("borrower", e.target.value)}
              style={{ padding: 6, borderRadius: 6, border: "1px solid #ccd5ff" }}
            />
          </label>
          <label style={labelStyle}>
            Lender
            <select
              value={form.lender}
              onChange={(e) => setField("lender", e.target.value)}
              style={{ padding: 6, borderRadius: 6, border: "1px solid #ccd5ff" }}
            >
              {master.lenders.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <label style={labelStyle}>
            Loan Officer
            <select
              value={form.loanOfficer}
              onChange={(e) => setField("loanOfficer", e.target.value)}
              style={{ padding: 6, borderRadius: 6, border: "1px solid #ccd5ff" }}
            >
              {master.los.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>

          <label style={labelStyle}>
            LOA
            <select
              value={form.loaName}
              onChange={(e) => setField("loaName", e.target.value)}
              style={{ padding: 6, borderRadius: 6, border: "1px solid #ccd5ff" }}
            >
              {master.loas.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <label style={labelStyle}>
            JLO
            <select
              value={form.jloName}
              onChange={(e) => setField("jloName", e.target.value)}
              style={{ padding: 6, borderRadius: 6, border: "1px solid #ccd5ff" }}
            >
              {master.jlos.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <label style={labelStyle}>
            Processor
            <select
              value={form.processorName}
              onChange={(e) => setField("processorName", e.target.value)}
              style={{ padding: 6, borderRadius: 6, border: "1px solid #ccd5ff" }}
            >
              {master.processors.map((l) => (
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
            label="Total Check Received"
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
            LO % of Net Check
            <select
              value={form.loCompPercent}
              onChange={(e) =>
                setField("loCompPercent", Number(e.target.value))
              }
              style={{ padding: 6, borderRadius: 6, border: "1px solid #ccd5ff" }}
            >
              {[20, 25, 30, 35, 40, 45, 50, 55, 60].map((n) => (
                <option key={n} value={n}>
                  {n}%
                </option>
              ))}
            </select>
          </label>
          <label style={labelStyle}>
            JLO (bps of Loan)
            <select
              value={form.jloCompBps}
              onChange={(e) =>
                setField("jloCompBps", Number(e.target.value))
              }
              style={{ padding: 6, borderRadius: 6, border: "1px solid #ccd5ff" }}
            >
              {[10, 15, 20, 25, 30, 40, 50].map((n) => (
                <option key={n} value={n}>
                  {n} bps
                </option>
              ))}
            </select>
          </label>
          <label style={labelStyle}>
            LOA Comp ($)
            <select
              value={form.loaComp}
              onChange={(e) => setField("loaComp", Number(e.target.value))}
              style={{ padding: 6, borderRadius: 6, border: "1px solid #ccd5ff" }}
            >
              {[50, 100].map((v) => (
                <option key={v} value={v}>
                  {fmt(v)}
                </option>
              ))}
            </select>
          </label>
          <label style={labelStyle}>
            Processor Fee ($) – Company pays
            <select
              value={form.processorComp}
              onChange={(e) =>
                setField("processorComp", Number(e.target.value))
              }
              style={{ padding: 6, borderRadius: 6, border: "1px solid #ccd5ff" }}
            >
              {[50, 75, 100].map((v) => (
                <option key={v} value={v}>
                  {fmt(v)}
                </option>
              ))}
            </select>
          </label>

          <label style={labelStyle}>
            Funding Date
            <input
              type="date"
              value={form.fundingDate}
              onChange={(e) => setField("fundingDate", e.target.value)}
              style={{ padding: 6, borderRadius: 6, border: "1px solid #ccd5ff" }}
            />
          </label>
          <label style={labelStyle}>
            Check Date
            <input
              type="date"
              value={form.checkDate}
              onChange={(e) => setField("checkDate", e.target.value)}
              style={{ padding: 6, borderRadius: 6, border: "1px solid #ccd5ff" }}
            />
          </label>
          <label style={labelStyle}>
            Pay Period
            <select
              value={form.payPeriod}
              onChange={(e) => setField("payPeriod", e.target.value)}
              style={{ padding: 6, borderRadius: 6, border: "1px solid #ccd5ff" }}
            >
              <option value="1-15">1st - 15th</option>
              <option value="16-end">16th - End</option>
            </select>
          </label>
        </div>

        <div style={{ marginTop: 12, display: "flex", gap: 10, alignItems: "flex-start" }}>
          <div>
            <button type="submit" style={primaryButton}>
              {form.id ? "Save Changes" : "Add Entry"}
            </button>
            <button type="button" style={secondaryButton} onClick={onCancel}>
              Cancel
            </button>
          </div>
          <div
            style={{
              background: "#f7f9ff",
              padding: 10,
              borderRadius: 8,
              fontSize: 13,
              flex: 1,
            }}
          >
            <div><strong>Net Check:</strong> {fmt(preview.netCheck)}</div>
            <div>
              <strong>LO Base Comp:</strong> {fmt(preview.loBase)} &nbsp;|&nbsp;
              <strong>LO Excess over 2.5%:</strong> {fmt(preview.loExcess)}
            </div>
            <div>
              <strong>LO Total Income:</strong> {fmt(preview.loComp)}
            </div>
            <div>
              <strong>JLO Income:</strong> {fmt(preview.jloComp)} &nbsp;|&nbsp;
              <strong>LOA:</strong> {fmt(preview.loaDollars)}
            </div>
            <div>
              <strong>Processor (Company Pays):</strong> {fmt(preview.proc)} &nbsp;|&nbsp;
              <strong>OM (10 bps):</strong> {fmt(preview.omIncome)}
            </div>
            <div>
              <strong>LO Gross:</strong> {fmt(preview.loGross)}
            </div>
            <div>
              <strong>Net to SNS After LO, OM & Processor:</strong> {fmt(preview.netToSNS)}
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}

/* ---------- Reports ---------- */

function Reports({
  master,
  rows,
  totals,
  filter,
  setFilter,
  showTotals,
  setShowTotals,
}) {
  return (
    <div
      style={{
        background: "white",
        borderRadius: 10,
        padding: 14,
        boxShadow: "0 4px 10px rgba(12,20,40,0.04)",
      }}
    >
      <h3 style={{ marginTop: 0 }}>Reports (for emailing to staff)</h3>
      <div
        style={{
          display: "flex",
          gap: 10,
          alignItems: "center",
          marginBottom: 10,
          flexWrap: "wrap",
        }}
      >
        <select
          value={filter.role}
          onChange={(e) =>
            setFilter((prev) => ({
              ...prev,
              role: e.target.value,
              name: "",
            }))
          }
          style={{ padding: 6, borderRadius: 6, border: "1px solid #ccd5ff" }}
        >
          <option value="all">All</option>
          <option value="lo">Loan Officer</option>
          <option value="loa">LOA</option>
          <option value="jlo">JLO</option>
        </select>

        {filter.role !== "all" && (
          <select
            value={filter.name}
            onChange={(e) =>
              setFilter((prev) => ({ ...prev, name: e.target.value }))
            }
            style={{ padding: 6, borderRadius: 6, border: "1px solid #ccd5ff" }}
          >
            <option value="">Select name</option>
            {(filter.role === "lo"
              ? master.los
              : filter.role === "loa"
              ? master.loas
              : master.jlos
            ).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        )}

        <select
          value={filter.period}
          onChange={(e) =>
            setFilter((prev) => ({ ...prev, period: e.target.value }))
          }
          style={{ padding: 6, borderRadius: 6, border: "1px solid #ccd5ff" }}
        >
          <option value="all">All periods</option>
          <option value="1-15">1st - 15th</option>
          <option value="16-end">16th - End</option>
        </select>

        <label style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <input
            type="checkbox"
            checked={showTotals}
            onChange={(e) => setShowTotals(e.target.checked)}
          />{" "}
          Show totals row
        </label>
      </div>

      {showTotals && (
        <div style={{ marginBottom: 8, fontSize: 13 }}>
          <strong>Totals for this report:</strong>{" "}
          Net: {fmt(totals.net)} · LO: {fmt(totals.lo)} · JLO:{" "}
          {fmt(totals.jlo)} · LOA: {fmt(totals.loa)} · Processor:{" "}
          {fmt(totals.processor)}
        </div>
      )}

      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead style={{ background: "#f8fbff" }}>
          <tr>
            <th style={th}>Loan #</th>
            <th style={th}>Borrower</th>
            <th style={th}>LO</th>
            <th style={th}>JLO</th>
            <th style={th}>LOA</th>
            <th style={th}>Loan Amount</th>
            <th style={th}>Net Check</th>
            <th style={th}>LO Comp</th>
            <th style={th}>JLO Comp</th>
            <th style={th}>LOA Comp</th>
            <th style={th}>Processor</th>
            <th style={th}>Pay Period</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td style={td} colSpan={12}>
                No entries match this filter.
              </td>
            </tr>
          )}
          {rows.map((e) => (
            <tr key={e.id}>
              <td style={td}>{e.loanNumber}</td>
              <td style={td}>{e.borrower}</td>
              <td style={td}>{e.loanOfficer}</td>
              <td style={td}>{e.jloName}</td>
              <td style={td}>{e.loaName}</td>
              <td style={td}>{fmt(e.loanAmount)}</td>
              <td style={td}>{fmt(e.netCheck)}</td>
              <td style={td}>{fmt(e.loComp)}</td>
              <td style={td}>{fmt(e.jloComp)}</td>
              <td style={td}>{fmt(e.loaComp)}</td>
              <td style={td}>{fmt(e.processorComp)}</td>
              <td style={td}>{e.payPeriod}</td>
            </tr>
          ))}
          {showTotals && rows.length > 0 && (
            <tr style={{ background: "#f2f6ff" }}>
              <td style={td} colSpan={6}>
                <strong>Totals</strong>
              </td>
              <td style={td}>
                <strong>{fmt(totals.net)}</strong>
              </td>
              <td style={td}>
                <strong>{fmt(totals.lo)}</strong>
              </td>
              <td style={td}>
                <strong>{fmt(totals.jlo)}</strong>
              </td>
              <td style={td}>
                <strong>{fmt(totals.loa)}</strong>
              </td>
              <td style={td}>
                <strong>{fmt(totals.processor)}</strong>
              </td>
              <td style={td}></td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- Company Paid ---------- */

function CompanyPaid({
  master,
  addCompanyPaid,
  outstanding,
  allFees,
  markInvoiced,
}) {
  const [form, setForm] = useState({
    loanNumber: "",
    borrower: "",
    loName: master.los[0] || "",
    feeType: "Appraisal",
    amount: 0,
    date: today(),
  });

  useEffect(() => {
    if (!master.los.includes(form.loName) && master.los.length) {
      setForm((prev) => ({ ...prev, loName: master.los[0] }));
    }
  }, [master.los, form.loName]);

  function handleAdd() {
    if (!form.loanNumber || !form.borrower || !form.amount) {
      alert("Loan #, borrower, and amount are required.");
      return;
    }
    addCompanyPaid({
      ...form,
      amount: Number(form.amount || 0),
    });
    alert("Company-paid fee recorded.");
    setForm((prev) => ({
      ...prev,
      loanNumber: "",
      borrower: "",
      amount: 0,
    }));
  }

  return (
    <div
      style={{
        background: "white",
        borderRadius: 10,
        padding: 14,
        boxShadow: "0 4px 10px rgba(12,20,40,0.04)",
      }}
    >
      <h3 style={{ marginTop: 0 }}>Company Paid Fees</h3>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
          gap: 10,
          marginBottom: 10,
        }}
      >
        <label style={labelStyle}>
          Loan #
          <input
            value={form.loanNumber}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, loanNumber: e.target.value }))
            }
            style={{ padding: 6, borderRadius: 6, border: "1px solid #ccd5ff" }}
          />
        </label>
        <label style={labelStyle}>
          Borrower
          <input
            value={form.borrower}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, borrower: e.target.value }))
            }
            style={{ padding: 6, borderRadius: 6, border: "1px solid #ccd5ff" }}
          />
        </label>
        <label style={labelStyle}>
          Loan Officer
          <select
            value={form.loName}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, loName: e.target.value }))
            }
            style={{ padding: 6, borderRadius: 6, border: "1px solid #ccd5ff" }}
          >
            {master.los.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
        <label style={labelStyle}>
          Fee Type
          <select
            value={form.feeType}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, feeType: e.target.value }))
            }
            style={{ padding: 6, borderRadius: 6, border: "1px solid #ccd5ff" }}
          >
            <option>Appraisal</option>
            <option>HOA</option>
            <option>Credit Report</option>
            <option>Other</option>
          </select>
        </label>
        <CurrencyInput
          label="Amount"
          value={form.amount}
          onChange={(num) => setForm((prev) => ({ ...prev, amount: num }))}
        />
      </div>
      <div style={{ marginBottom: 10 }}>
        <label style={labelStyle}>
          Date Paid
          <input
            type="date"
            value={form.date}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, date: e.target.value }))
            }
            style={{ padding: 6, borderRadius: 6, border: "1px solid #ccd5ff", maxWidth: 200 }}
          />
        </label>
      </div>
      <button style={primaryButton} onClick={handleAdd}>
        Add Company Paid Fee
      </button>

      <h4 style={{ marginTop: 16 }}>Outstanding 60+ Days (Needs Invoice)</h4>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead style={{ background: "#f8fbff" }}>
          <tr>
            <th style={th}>Loan #</th>
            <th style={th}>Borrower</th>
            <th style={th}>LO</th>
            <th style={th}>Type</th>
            <th style={th}>Amount</th>
            <th style={th}>Age (days)</th>
            <th style={th}>Action</th>
          </tr>
        </thead>
        <tbody>
          {outstanding.length === 0 && (
            <tr>
              <td style={td} colSpan={7}>
                No outstanding items over 60 days.
              </td>
            </tr>
          )}
          {outstanding.map((c) => (
            <tr key={c.id}>
              <td style={td}>{c.loanNumber}</td>
              <td style={td}>{c.borrower}</td>
              <td style={td}>{c.loName}</td>
              <td style={td}>{c.feeType}</td>
              <td style={td}>{fmt(c.amount)}</td>
              <td style={td}>{daysBetween(c.date || today(), today())}</td>
              <td style={td}>
                <button
                  style={secondaryButton}
                  onClick={() => {
                    if (
                      window.confirm(
                        `Mark invoice created for ${c.loanNumber} (${fmt(
                          c.amount
                        )})?`
                      )
                    ) {
                      markInvoiced(c.id);
                    }
                  }}
                >
                  Mark Invoiced
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h4 style={{ marginTop: 16 }}>All Company Paid Fees</h4>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead style={{ background: "#f8fbff" }}>
          <tr>
            <th style={th}>Loan #</th>
            <th style={th}>Borrower</th>
            <th style={th}>LO</th>
            <th style={th}>Type</th>
            <th style={th}>Amount</th>
            <th style={th}>Date</th>
            <th style={th}>Status</th>
          </tr>
        </thead>
        <tbody>
          {allFees.length === 0 && (
            <tr>
              <td style={td} colSpan={7}>
                No company-paid items recorded yet.
              </td>
            </tr>
          )}
          {allFees.map((c) => (
            <tr key={c.id}>
              <td style={td}>{c.loanNumber}</td>
              <td style={td}>{c.borrower}</td>
              <td style={td}>{c.loName}</td>
              <td style={td}>{c.feeType}</td>
              <td style={td}>{fmt(c.amount)}</td>
              <td style={td}>{c.date}</td>
              <td style={td}>{c.invoiced ? "Invoiced" : "Open"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- Settings ---------- */

function Settings({ master, addToList, removeFromList }) {
  const sections = [
    ["lenders", "Lenders"],
    ["los", "Loan Officers"],
    ["loas", "LOAs"],
    ["jlos", "JLOs"],
    ["processors", "Processors"],
  ];
  return (
    <div
      style={{
        background: "white",
        borderRadius: 10,
        padding: 14,
        boxShadow: "0 4px 10px rgba(12,20,40,0.04)",
      }}
    >
      <h3 style={{ marginTop: 0 }}>Settings</h3>
      {sections.map(([key, label]) => (
        <div
          key={key}
          style={{
            marginBottom: 12,
            borderBottom: "1px solid #eef2ff",
            paddingBottom: 8,
          }}
        >
          <div style={{ fontWeight: 600, marginBottom: 4 }}>{label}</div>
          <div style={{ fontSize: 13, marginBottom: 4 }}>
            {master[key].length ? master[key].join(", ") : <em>None yet</em>}
          </div>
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
