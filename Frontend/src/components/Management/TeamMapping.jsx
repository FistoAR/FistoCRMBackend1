import { useState, useEffect, useMemo } from "react";
import { Users, Search, Check, Loader2, Save, X, CheckCircle2, AlertCircle } from "lucide-react";

const API_BASE = import.meta.env.VITE_API_BASE_URL;

const getInitials = (name) => {
  if (!name) return "?";
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const TeamMapping = () => {
  const [teamHeads, setTeamHeads] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [allMappings, setAllMappings] = useState({});
  const [selectedHeadId, setSelectedHeadId] = useState("");
  const [selectedMemberIds, setSelectedMemberIds] = useState([]);
  const [search, setSearch] = useState("");
  const [desigFilter, setDesigFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const [headsRes, empRes, mapRes] = await Promise.all([
          fetch(`${API_BASE}/project/teamHeads`),
          fetch(`${API_BASE}/hr/employees`),
          fetch(`${API_BASE}/team-mapping`),
        ]);
        const headsJson = await headsRes.json();
        const empJson = await empRes.json();
        const mapJson = await mapRes.json();

        const headsList = headsJson.data || [];
        const empList = empJson.employees || empJson.data || [];
        const mappings = mapJson.data || {};

        setTeamHeads(headsList);
        setEmployees(empList);
        setAllMappings(mappings);

        if (headsList.length > 0) {
          const firstId = headsList[0].id;
          setSelectedHeadId(firstId);
          setSelectedMemberIds(mappings[firstId] || []);
        }
      } catch (err) {
        console.error("Failed to load team mapping data:", err);
        setMessage({ type: "error", text: "Failed to load team mapping data." });
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  const handleSelectHead = (headId) => {
    setSelectedHeadId(headId);
    setSelectedMemberIds(allMappings[headId] || []);
    setMessage(null);
  };

  const toggleMember = (empId) => {
    setSelectedMemberIds((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId],
    );
    setMessage(null);
  };

  const handleSave = async () => {
    if (!selectedHeadId) return;
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch(`${API_BASE}/team-mapping`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamHeadId: selectedHeadId,
          employeeIds: selectedMemberIds,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setAllMappings((prev) => ({
          ...prev,
          [selectedHeadId]: json.data.employeeIds,
        }));
        setMessage({ type: "success", text: "Team mapping saved successfully." });
      } else {
        setMessage({ type: "error", text: json.message || "Failed to save mapping." });
      }
    } catch {
      setMessage({ type: "error", text: "Failed to save team mapping." });
    } finally {
      setSaving(false);
    }
  };

  const designations = useMemo(
    () =>
      Array.from(new Set(employees.map((e) => e.designation).filter(Boolean))).sort(),
    [employees],
  );

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((emp) => {
      if (emp.employee_id === selectedHeadId) return false;
      if (desigFilter !== "all" && emp.designation !== desigFilter) return false;
      if (q) {
        return (
          (emp.employee_name || "").toLowerCase().includes(q) ||
          (emp.employee_id || "").toLowerCase().includes(q) ||
          (emp.designation || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [employees, selectedHeadId, desigFilter, search]);

  const handleSelectAllFiltered = () => {
    const filteredIds = filteredEmployees.map((e) => e.employee_id);
    setSelectedMemberIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    setMessage(null);
  };

  const handleClearFiltered = () => {
    const filteredSet = new Set(filteredEmployees.map((e) => e.employee_id));
    setSelectedMemberIds((prev) => prev.filter((id) => !filteredSet.has(id)));
    setMessage(null);
  };

  if (loading) {
    return (
      <div className="bg-white rounded-[1vw] border border-slate-200 p-[1.4vw] animate-pulse space-y-[1vw]">
        <div className="flex items-center justify-between">
          <div className="h-[1.8vw] bg-slate-200 rounded-[0.4vw] w-[14vw]" />
          <div className="h-[2.2vw] bg-slate-200 rounded-[0.5vw] w-[9vw]" />
        </div>
        <div className="h-[2.4vw] bg-slate-100 rounded-[0.5vw] w-full" />
        <div className="grid grid-cols-3 gap-[0.8vw]">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-[3.8vw] bg-slate-100 rounded-[0.7vw]" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-[1vw] border border-slate-200/80 shadow-sm p-[1.4vw] space-y-[1vw]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-[0.8vw] border-b border-slate-100 pb-[0.9vw]">
        <div className="flex items-center gap-[0.7vw]">
          <div className="w-[2.4vw] h-[2.4vw] min-w-[34px] min-h-[34px] rounded-[0.65vw] bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <Users className="w-[1.2vw] h-[1.2vw] min-w-[18px] min-h-[18px]" />
          </div>
          <div>
            <h2 className="text-[1vw] font-semibold text-gray-900 leading-tight">
              Team Head Mapping
            </h2>
            <p className="text-[0.75vw] text-gray-500 mt-[0.15vw]">
              Assign employees from any designation under a Team Head for reports
            </p>
          </div>
        </div>

        <div className="flex items-center gap-[0.6vw]">
          <span className="px-[0.7vw] py-[0.35vw] rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[0.75vw] font-semibold whitespace-nowrap">
            {selectedMemberIds.length} Selected
          </span>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !selectedHeadId}
            className="inline-flex items-center gap-[0.4vw] px-[1.1vw] py-[0.5vw] bg-blue-600 hover:bg-blue-700 active:scale-[0.98] disabled:opacity-50 text-white text-[0.8vw] font-semibold rounded-[0.55vw] shadow-xs transition-all cursor-pointer whitespace-nowrap"
          >
            {saving ? (
              <Loader2 className="w-[0.95vw] h-[0.95vw] animate-spin" />
            ) : (
              <Save className="w-[0.95vw] h-[0.95vw]" />
            )}
            <span>Save Mapping</span>
          </button>
        </div>
      </div>

      {/* Feedback Alert */}
      {message && (
        <div
          className={`flex items-center justify-between gap-[0.5vw] px-[0.9vw] py-[0.55vw] rounded-[0.6vw] text-[0.8vw] font-medium border ${
            message.type === "success"
              ? "bg-green-50 text-green-700 border-green-200"
              : "bg-red-50 text-red-700 border-red-200"
          }`}
        >
          <div className="flex items-center gap-[0.4vw]">
            {message.type === "success" ? (
              <CheckCircle2 className="w-[1vw] h-[1vw] shrink-0" />
            ) : (
              <AlertCircle className="w-[1vw] h-[1vw] shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setMessage(null)}
            className="p-[0.2vw] rounded hover:bg-black/5 cursor-pointer"
          >
            <X className="w-[0.9vw] h-[0.9vw]" />
          </button>
        </div>
      )}

      {/* Controls */}
      <div className="flex flex-wrap items-end gap-[0.8vw]">
        <div className="min-w-[16vw]">
          <label className="block text-[0.72vw] font-semibold text-gray-600 mb-[0.3vw]">
            Select Team Head
          </label>
          <select
            value={selectedHeadId}
            onChange={(e) => handleSelectHead(e.target.value)}
            className="w-full px-[0.7vw] py-[0.48vw] text-[0.8vw] font-medium text-gray-800 border border-slate-300 rounded-[0.55vw] bg-slate-50/70 hover:bg-white focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all cursor-pointer"
          >
            {teamHeads.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name} ({h.department})
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1 min-w-[15vw]">
          <label className="block text-[0.72vw] font-semibold text-gray-600 mb-[0.3vw]">
            Search Employee
          </label>
          <div className="relative">
            <Search className="w-[0.95vw] h-[0.95vw] text-gray-400 absolute left-[0.7vw] top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by name, ID, or designation..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-[2.2vw] pr-[0.8vw] py-[0.48vw] text-[0.8vw] text-gray-800 border border-slate-300 rounded-[0.55vw] bg-slate-50/70 hover:bg-white focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
          </div>
        </div>

        <div className="min-w-[12vw]">
          <label className="block text-[0.72vw] font-semibold text-gray-600 mb-[0.3vw]">
            Filter Designation
          </label>
          <select
            value={desigFilter}
            onChange={(e) => setDesigFilter(e.target.value)}
            className="w-full px-[0.7vw] py-[0.48vw] text-[0.8vw] font-medium text-gray-800 border border-slate-300 rounded-[0.55vw] bg-slate-50/70 hover:bg-white focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all cursor-pointer"
          >
            <option value="all">All Designations</option>
            {designations.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-[0.4vw]">
          <button
            type="button"
            onClick={handleSelectAllFiltered}
            className="px-[0.7vw] py-[0.48vw] text-[0.75vw] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-[0.55vw] transition-colors cursor-pointer whitespace-nowrap"
          >
            Select All
          </button>
          <button
            type="button"
            onClick={handleClearFiltered}
            className="px-[0.7vw] py-[0.48vw] text-[0.75vw] font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 border border-gray-200 rounded-[0.55vw] transition-colors cursor-pointer whitespace-nowrap"
          >
            Clear
          </button>
        </div>
      </div>

      {/* Employee Cards Grid */}
      {filteredEmployees.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-[3vw] text-gray-500 border border-dashed border-slate-200 rounded-[0.8vw]">
          <Users className="w-[2.5vw] h-[2.5vw] text-gray-300 mb-[0.5vw]" />
          <p className="text-[0.88vw] font-medium">No matching employees found</p>
          <p className="text-[0.74vw] text-gray-400">Try adjusting your search or designation filter</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[0.65vw] max-h-[54vh] overflow-y-auto pr-[0.3vw] py-[0.2vw]">
          {filteredEmployees.map((emp) => {
            const isSelected = selectedMemberIds.includes(emp.employee_id);
            return (
              <button
                key={emp.employee_id}
                type="button"
                onClick={() => toggleMember(emp.employee_id)}
                className={`flex items-center justify-between gap-[0.65vw] p-[0.7vw] rounded-[0.75vw] border text-left transition-all cursor-pointer ${
                  isSelected
                    ? "bg-blue-50/80 border-blue-400 shadow-xs"
                    : "bg-slate-50/60 border-slate-200 hover:bg-white hover:border-slate-300"
                }`}
              >
                <div className="flex items-center gap-[0.6vw] min-w-0">
                  <div
                    className={`w-[2.1vw] h-[2.1vw] min-w-[30px] min-h-[30px] rounded-full flex items-center justify-center text-[0.7vw] font-bold shrink-0 transition-colors ${
                      isSelected
                        ? "bg-blue-600 text-white"
                        : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {getInitials(emp.employee_name)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[0.82vw] font-semibold text-gray-900 truncate leading-tight">
                      {emp.employee_name}
                    </div>
                    <div className="text-[0.68vw] text-gray-500 truncate mt-[0.15vw]">
                      {emp.designation} · {emp.employee_id}
                    </div>
                  </div>
                </div>
                <div
                  className={`w-[1.2vw] h-[1.2vw] min-w-[18px] min-h-[18px] rounded-[0.3vw] border flex items-center justify-center shrink-0 transition-colors ${
                    isSelected
                      ? "bg-blue-600 border-blue-600 text-white"
                      : "bg-white border-slate-300"
                  }`}
                >
                  {isSelected && <Check className="w-[0.8vw] h-[0.8vw]" />}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default TeamMapping;
