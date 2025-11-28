// src/components/Dashboard.js
import React, { useState } from "react";
import { fmt, primaryButtonStyle, secondaryButtonStyle, labelStyle } from "./helpers";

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

function Detail({ label, value }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: "#667" }}>{label}</div>
      <div style={{ fontWeight: 500 }}>{value}</div>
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
        <Detail
          label="Processor Fee (Company)"
          value={fmt(entry.processorComp)}
        />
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

export default function Dashboard({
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

  return (
    <div style={{ marginBottom: 20 }}>
      <div
        style={{
          display: "flex",
          gap: 12,
          marginBottom: 12,
          flexWrap: "wrap",
        }}
      >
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
          <div>
            <h3 style={{ margin: 0 }}>All Entries (Ledger)</h3>
            <div style={{ fontSize: 12, color: "#667" }}>
              Click “Details” for full breakdown, or “Edit” to make changes.
            </div>
          </div>
          <div>
            <button style={secondaryButtonStyle} onClick={onExport}>
              Export Data
            </button>
            <button style={secondaryButtonStyle} onClick={onImport}>
              Import Data
            </button>
            <button style={primaryButtonStyle} onClick={goAddEntry}>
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
                      style={{ ...secondaryButtonStyle, marginRight: 4 }}
                      onClick={() => toggleDetails(e.id)}
                    >
                      {expandedId === e.id ? "Hide Details ▲" : "Details ▼"}
                    </button>
                    <button
                      style={{ ...secondaryButtonStyle, marginRight: 4 }}
                      onClick={() => onEdit(e.id)}
                    >
                      Edit
                    </button>
                    <button
                      style={secondaryButtonStyle}
                      onClick={() => onDelete(e.id)}
                    >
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
