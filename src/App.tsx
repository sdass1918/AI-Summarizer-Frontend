import React, { useState } from "react";

function parseMarkdownTable(markdown: string) {
  const lines = markdown.trim().split("\n");
  const tableStart = lines.findIndex((line) => line.trim().startsWith("|"));
  if (tableStart === -1) return null;
  const tableLines = lines
    .slice(tableStart)
    .filter((line) => line.trim().startsWith("|"));
  if (tableLines.length < 2) return null;
  const headers = tableLines[0]
    .split("|")
    .map((h) => h.trim())
    .filter(Boolean);
  const rows = tableLines.slice(2).map((line) => {
    const cells = line
      .split("|")
      .map((c) => c.trim())
      .filter(Boolean);
    return headers.reduce((obj, header, i) => {
      obj[header] = cells[i] || "";
      return obj;
    }, {} as Record<string, string>);
  });
  return { headers, rows };
}

function App() {
  const [file, setFile] = useState<File | null>(null);
  const [prompt, setPrompt] = useState("");
  const [summary, setSummary] = useState("");
  const [transcript, setTranscript] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Table editing state
  const parsed = parseMarkdownTable(summary);
  const [tableData, setTableData] = useState(parsed ? parsed.rows : []);
  const [tableHeaders, setTableHeaders] = useState(
    parsed ? parsed.headers : []
  );

  // Sync table state with summary changes
  React.useEffect(() => {
    if (parsed) {
      setTableData(parsed.rows);
      setTableHeaders(parsed.headers);
    } else {
      setTableData([]);
      setTableHeaders([]);
    }
  }, [summary]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFile(e.target.files?.[0] || null);
  };

  const handleGenerateSummary = async () => {
    setLoading(true);
    setError("");
    setSuccess("");
    if (!file || !prompt) {
      setError("Please upload a transcript and enter a prompt.");
      setLoading(false);
      return;
    }
    const formData = new FormData();
    formData.append("transcript", file);
    formData.append("prompt", prompt);
    try {
      const res = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/upload`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (data.summary) {
        setSummary(data.summary);
        setTranscript(data.transcript);
      } else {
        setError(data.error || "Failed to generate summary.");
      }
    } catch (err) {
      setError("Server error.");
    }
    setLoading(false);
  };

  const handleShare = async () => {
    setLoading(true);
    setError("");
    setSuccess("");
    if (!email || !summary) {
      setError("Please enter an email and generate/edit the summary.");
      setLoading(false);
      return;
    }
    // Replace with your backend email endpoint
    try {
      const res = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, summary }),
      });
      const data = await res.json();
      if (data.success) {
        setSuccess(`Summary shared via email! Preview URL: ${data.previewUrl}`);
      } else {
        setError(data.error || "Failed to send email.");
      }
    } catch (err) {
      setError("Server error.");
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded shadow p-6 space-y-4">
        <h1 className="text-xl font-bold mb-2">Transcript Summarizer</h1>
        <input
          type="file"
          accept=".txt"
          onChange={handleFileChange}
          className="block w-full mb-2 border border-gray-300 rounded px-2 py-1"
        />
        <textarea
          placeholder="Enter your prompt/instruction..."
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          className="block w-full mb-2 border border-gray-300 rounded px-2 py-1"
          rows={2}
        />
        <button
          onClick={handleGenerateSummary}
          disabled={loading}
          className="w-full bg-blue-500 text-white py-2 rounded hover:bg-blue-600 disabled:opacity-50"
        >
          {loading ? "Generating..." : "Generate Summary"}
        </button>
        {error && <div className="text-red-500 text-sm">{error}</div>}
        {summary && parsed ? (
          <div className="mt-4">
            <label className="block font-semibold mb-1">
              Editable Action Items Table:
            </label>
            <div className="overflow-x-auto">
              <table className="min-w-full border border-gray-300 text-sm">
                <thead>
                  <tr>
                    {tableHeaders.map((h) => (
                      <th key={h} className="border px-2 py-1 bg-gray-100">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tableData.map((row, i) => (
                    <tr key={i}>
                      {tableHeaders.map((h, j) => (
                        <td key={h} className="border px-2 py-1">
                          <input
                            type="text"
                            value={row[h]}
                            onChange={(e) => {
                              const newTableData = tableData.map((r, idx) =>
                                idx === i ? { ...r, [h]: e.target.value } : r
                              );
                              setTableData(newTableData);
                              // Regenerate markdown summary
                              const headerLine =
                                "| " + tableHeaders.join(" | ") + " |";
                              const separatorLine =
                                "| " +
                                tableHeaders.map(() => "---").join(" | ") +
                                " |";
                              const rowLines = newTableData.map(
                                (row) =>
                                  "| " +
                                  tableHeaders
                                    .map((hh) => row[hh])
                                    .join(" | ") +
                                  " |"
                              );
                              // Find any non-table lines before the table
                              const lines = summary.trim().split("\n");
                              const tableStart = lines.findIndex((line) =>
                                line.trim().startsWith("|")
                              );
                              const beforeTable =
                                tableStart > 0
                                  ? lines.slice(0, tableStart)
                                  : [];
                              const newSummary = [
                                ...beforeTable,
                                headerLine,
                                separatorLine,
                                ...rowLines,
                              ].join("\n");
                              setSummary(newSummary);
                            }}
                            className="w-full border rounded px-1 py-0.5"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          summary && (
            <div className="mt-4">
              <label className="block font-semibold mb-1">
                Editable Summary:
              </label>
              <textarea
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className="block w-full border border-gray-300 rounded px-2 py-1"
                rows={6}
              />
            </div>
          )
        )}
        {summary && (
          <div className="mt-4">
            <input
              type="email"
              placeholder="Recipient email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="block w-full mb-2 border border-gray-300 rounded px-2 py-1"
            />
            <button
              onClick={handleShare}
              disabled={loading}
              className="w-full bg-green-500 text-white py-2 rounded hover:bg-green-600 disabled:opacity-50"
            >
              {loading ? "Sharing..." : "Share via Email"}
            </button>
            {success && (
              <div className="text-green-600 text-sm mt-2">{success}</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
