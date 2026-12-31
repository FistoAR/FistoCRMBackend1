import { createPortal } from "react-dom";
import { Icon as IconifyIcon } from "@iconify/react";

const GUIDE_SECTIONS = [
  {
    title: "Main Tabs",
    icon: "lucide:layout-dashboard",
    color: "text-blue-600",
    bg: "bg-blue-50",
    items: [
      { name: "Dashboard", desc: "Shows a quick overview of your work, tasks, and key updates." },
      { name: "Employee Reports", desc: "View and manage daily or submitted employee work reports." },
      { name: "Employee Request", desc: "Submit and track leave, permission, or other workplace requests." },
      { name: "Diary Reminder", desc: "Set and view personal reminders and important dates." },
      { name: "Sticky Notes", desc: "Save quick personal notes and to-do items." },
    ],
  },
  {
    title: "Projects",
    icon: "lucide:layers",
    color: "text-indigo-600",
    bg: "bg-indigo-50",
    items: [
      { name: "Analytics", desc: "View charts and summaries of your project and task progress." },
      { name: "Projects", desc: "Access assigned projects, task details, and daily tasks." },
      { name: "Unscheduled Task", desc: "View and log extra or ad-hoc tasks outside the regular schedule." },
      { name: "Task's Calendar", desc: "See all assigned tasks organized on a calendar timeline." },
      { name: "Master Resource", desc: "Access shared project files, documents, and reference resources." },
    ],
  },
  {
    title: "Top Bar Actions",
    icon: "solar:clock-circle-linear",
    color: "text-emerald-600",
    bg: "bg-emerald-50",
    items: [
      { name: "Mark Attendance", desc: "Check in, check out, and view your attendance timeline." },
      { name: "Missed Attendance", desc: "Check notifications and status for missed attendance requests." },
      { name: "Notifications", desc: "View alerts, updates, and important messages." },
      { name: "Profile", desc: "View and manage your personal account details." },
    ],
  },
];

export default function HelpGuideModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[9999] bg-black/35 backdrop-blur-[2px] flex items-center justify-center p-[2vw] modal-backdrop-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-[1vw] shadow-2xl border border-gray-200 w-[52vw] max-h-[82vh] flex flex-col overflow-hidden modal-pop-in"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-[1.4vw] py-[1vw] border-b border-gray-200 bg-gradient-to-r from-blue-50/70 to-indigo-50/70 shrink-0">
          <div className="flex items-center gap-[0.55vw]">
            <div className="w-[2.1vw] h-[2.1vw] rounded-[0.55vw] bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
              <IconifyIcon icon="solar:book-2-bold-duotone" className="w-[1.2vw] h-[1.2vw]" />
            </div>
            <div>
              <h2 className="text-[1.02vw] font-semibold text-gray-900 leading-tight">
                CRM Help Guide
              </h2>
              <p className="text-[0.68vw] text-gray-500 mt-[0.1vw]">
                Quick overview of every module and action in Fisto CRM
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-[0.35vw] rounded-[0.45vw] text-gray-500 hover:text-gray-900 hover:bg-white/80 transition-colors cursor-pointer"
          >
            <IconifyIcon icon="lucide:x" className="w-[1.1vw] h-[1.1vw]" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-[1.4vw] py-[1.1vw] space-y-[1.1vw]">
          {GUIDE_SECTIONS.map((section) => (
            <div
              key={section.title}
              className="border border-gray-200/80 rounded-[0.75vw] overflow-hidden"
            >
              <div className={`flex items-center gap-[0.5vw] px-[0.9vw] py-[0.55vw] ${section.bg} border-b border-gray-200/60`}>
                <IconifyIcon icon={section.icon} className={`w-[1vw] h-[1vw] ${section.color}`} />
                <h3 className={`text-[0.8vw] font-semibold ${section.color}`}>
                  {section.title}
                </h3>
              </div>
              <div className="divide-y divide-gray-100">
                {section.items.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-start gap-[0.8vw] px-[0.9vw] py-[0.52vw] hover:bg-slate-50/70 transition-colors"
                  >
                    <span className="text-[0.75vw] font-semibold text-gray-900 w-[10.5vw] shrink-0">
                      {item.name}
                    </span>
                    <span className="text-[0.74vw] text-gray-600 leading-snug">
                      {item.desc}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}

          <p className="text-[0.68vw] text-gray-500 bg-slate-50 border border-gray-200/70 rounded-[0.55vw] px-[0.85vw] py-[0.55vw]">
            Depending on your role permissions, you may also see{" "}
            <strong className="text-gray-700">Marketing</strong>,{" "}
            <strong className="text-gray-700">HR</strong>,{" "}
            <strong className="text-gray-700">Project Head (Work Done)</strong>, or{" "}
            <strong className="text-gray-700">Management / Admin</strong> modules.
          </p>
        </div>

        {/* Footer */}
        <div className="flex justify-end px-[1.4vw] py-[0.75vw] border-t border-gray-100 bg-gray-50/80 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-[1.2vw] py-[0.42vw] rounded-[0.45vw] bg-zinc-900 hover:bg-black text-white text-[0.76vw] font-medium cursor-pointer transition-colors"
          >
            Got it
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

