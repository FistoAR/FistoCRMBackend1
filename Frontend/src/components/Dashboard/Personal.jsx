import React, { useState, useEffect, useRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { createPortal } from "react-dom";
import { Icon as IconifyIcon } from "@iconify/react";
import { useConfirm } from "../ConfirmContext";
import { useNotification } from "../NotificationContext";
// ─── SVG ICONS ───────────────────────────────────────────────────────────────
const Icon = ({ children, className, strokeWidth = "2" }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    {children}
  </svg>
);
const ChevronLeftIcon = ({ className }) => (
  <Icon className={className} strokeWidth="2.5">
    <polyline points="15 18 9 12 15 6" />
  </Icon>
);
const ChevronRightIcon = ({ className }) => (
  <Icon className={className} strokeWidth="2.5">
    <polyline points="9 18 15 12 9 6" />
  </Icon>
);
const ChevronDownIcon = ({ className }) => (
  <Icon className={className} strokeWidth="2">
    <polyline points="6 9 12 15 18 9" />
  </Icon>
);
const FilterIcon = ({ className }) => (
  <Icon className={className} strokeWidth="2">
    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
  </Icon>
);
const XCloseIcon = ({ className }) => (
  <Icon className={className} strokeWidth="2.5">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </Icon>
);
const MinimizeIcon = ({ className }) => (
  <Icon className={className}>
    <polyline points="4 14 10 14 10 20" />
    <polyline points="20 10 14 10 14 4" />
    <line x1="14" y1="10" x2="21" y2="3" />
    <line x1="3" y1="21" x2="10" y2="14" />
  </Icon>
);
const MaximizeIcon = ({ className }) => (
  <Icon className={className}>
    <polyline points="15 3 21 3 21 9" />
    <polyline points="9 21 3 21 3 15" />
    <line x1="21" y1="3" x2="14" y2="10" />
    <line x1="3" y1="21" x2="10" y2="14" />
  </Icon>
);
const CalendarIcon = ({ className }) => (
  <Icon className={className}>
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </Icon>
);
const StarIcon = ({ className }) => (
  <Icon className={className} fill="currentColor">
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
  </Icon>
);
const MegaphoneIcon = ({ className }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 488 486"
    className={className}
    fill="currentColor"
  >
    <path d="m374.3 2.3c-1.2 1.2-10.9 16-21.7 33-15 23.4-19.6 31.5-19.6 34-0.1 1.8 0.7 3.9 1.7 4.8 1 0.9 2.6 1.9 3.5 2.2 1 0.4 3 0.2 4.5-0.3 2.1-0.8 6-5.9 15.8-21.3 7.1-11.1 16.4-25.8 20.7-32.7 4.3-6.9 7.8-13.5 7.8-14.7 0-1.3-1.1-3.4-2.5-4.8-1.5-1.5-3.6-2.5-5.3-2.5-1.7 0-3.7 0.9-4.9 2.3zm-246.8 360.8c-12.1 7.1-25 14-28.8 15.4l-6.7 2.5c1 5.8 3.2 13.6 5.7 21 2.5 7.7 7.2 18.9 10.9 26 3.5 6.9 9.5 16.7 13.2 21.9 3.7 5.2 11.2 14.1 16.7 19.9 7.6 7.9 11.5 11.1 16 13.3 4.9 2.3 7.4 2.8 13.3 2.9 6.3 0 8.1-0.4 14-3.4 3.7-1.9 8.5-5.4 10.6-7.8 2.2-2.4 4.9-6.3 5.9-8.8 1.1-2.5 2.2-7.2 2.5-10.5 0.3-3.8-0.1-8-1.1-11.5-1.2-4.2-3.7-8.2-10.3-16.5-4.8-6.1-10.4-13.5-12.4-16.5-2.1-3-6.3-10.2-9.3-16-3-5.8-7.1-14.8-9-20-2-5.2-4.4-12.9-5.5-17-1.1-4.1-2.4-7.6-2.8-7.7-0.5 0-10.8 5.7-22.9 12.8zm80-356.9c-1.1 0.6-2.8 2.8-3.8 4.9-1 2.3-1.7 6.3-1.7 9.9 0 3.3 0.9 10.6 2 16.2 1.1 5.7 3.9 16.4 6.3 23.8 2.5 7.4 6.7 19.1 9.5 26 2.7 6.9 7.1 17.2 9.7 23 2.6 5.8 6.7 14.4 9.1 19.2l4.4 8.8c10.2-3.8 13.9-4.3 22-4.4 7.8-0.1 11.9 0.4 16 1.8 3 1 8 3.2 11 4.9 3 1.7 8 5.6 11 8.7 3 3 7 8.5 8.9 12 1.9 3.6 4 8.7 4.8 11.5 0.7 2.7 1.3 8.8 1.3 13.5 0 4.7-0.7 11-1.5 14-0.8 3-2.7 8-4.2 11-1.6 3-5.9 8.6-9.6 12.5l-6.8 7c10.5 15.4 18.5 26.5 24.6 34.6 6 8.1 15.7 20.2 21.5 27 5.8 6.7 13.9 15.3 18 19.1 4.1 3.8 10.8 9.2 14.8 11.9 3.9 2.7 8.9 5.2 11 5.5 2 0.4 4.8 0.3 6.2-0.2 1.4-0.5 3.3-2.5 4.3-4.4 1.5-2.9 1.8-5.2 1.4-14-0.2-6.1-1.3-14-2.6-19-1.2-4.7-3.8-13.5-5.8-19.5-1.9-6.1-5.7-16.4-8.3-23-2.6-6.6-6.9-17-9.5-23-2.7-6.1-10.1-21.4-16.5-34-6.5-12.7-16.1-30.7-21.5-40-5.4-9.4-13.2-22.4-17.3-29-4.1-6.6-11.1-17.4-15.5-24-4.4-6.6-12.3-17.9-17.5-25-5.2-7.2-13.3-17.7-18.1-23.5-4.7-5.7-12.4-14.5-17.1-19.4-4.7-4.9-11.9-11.6-16-14.9-4.1-3.3-9.7-7.1-12.5-8.3-2.7-1.3-6.1-2.4-7.5-2.3-1.4 0-3.4 0.5-4.5 1.1zm-24.3 21.5c-1.1 1.6-3.9 6.6-6.2 11.3-2.3 4.7-5.1 10.7-6.2 13.5-1.1 2.7-7.1 19.8-13.3 38-6.2 18.1-12.7 36.6-14.5 41-1.7 4.4-5.7 13.2-8.8 19.5-3.1 6.3-9.1 16.7-13.3 23-4.2 6.3-11.1 15.2-15.3 19.7l-7.6 8.3c53.7 93.4 69.6 120.9 70.1 121.5 0.5 0.7 3.3 0.4 8.1-0.8 4-0.9 11.1-2.3 15.8-2.9 4.7-0.7 16.6-1.2 26.5-1.2 10.6 0.1 22.9 0.8 30 1.7 6.6 0.9 24.6 4.2 40 7.2 15.4 3 32.9 6.5 39 7.6 6 1.1 17.1 2.3 24.5 2.6 7.9 0.4 13.8 0.3 14.2-0.3 0.4-0.5-2-2.9-5.4-5.4-3.4-2.5-10.4-8.8-15.7-14-5.3-5.2-13.4-14-18-19.5-4.6-5.5-12.7-15.9-18-23-5.4-7.2-14-19.3-19.3-27-5.2-7.7-13.5-20.3-18.3-28-4.9-7.7-13.7-22.6-19.7-33-6.1-10.5-16.8-30.7-23.8-45-7.1-14.3-15.8-33-19.3-41.5-3.5-8.5-8.5-21.6-11-29-2.6-7.4-5.8-18-7.2-23.5-1.4-5.5-2.8-13-3.1-16.8-0.3-3.7-0.9-6.7-1.4-6.7-0.5 0-1.8 1.2-2.8 2.7zm233.3 66.8c-17.6 10.1-32.8 19.5-33.8 20.7-1 1.3-1.8 3.3-1.7 4.5 0 1.3 1.1 3.4 2.5 4.8 1.5 1.5 3.6 2.5 5.3 2.5 1.7 0 14.6-6.9 34.2-18.1 17.3-10 32.5-19.2 33.8-20.5 1.3-1.4 2.2-3.7 2.2-5.4 0-1.7-0.9-3.9-2-5-1.2-1.2-3.3-2-5.2-2-2.5 0-11.6 4.8-35.3 18.5zm20.5 83.2c-26.5 1.2-30.8 1.6-33 3.2-1.6 1.2-2.6 3-2.8 5.2q-0.3 3.4 1.6 5.9c1.9 2.3 2.6 2.5 9.4 2.3 4-0.1 19.4-0.7 34.3-1.3 14.8-0.6 29.4-1.3 32.3-1.5 3.4-0.3 5.9-1.2 7.2-2.5 1.2-1.2 2-3.4 2-5.3 0-2-0.8-4-2.2-5.4-2-2-3.3-2.2-10.3-2.1-4.4 0-21.7 0.7-38.5 1.5zm-379.4 50.7c-15.3 8.9-30.2 18-33.1 20.3-3 2.4-7.5 6.9-10 10-2.5 3.2-6.1 8.9-8 12.8-1.9 3.8-4.1 9.9-4.9 13.5-0.9 3.6-1.6 11-1.6 16.5 0 7.1 0.6 12.2 2.1 17.5 1.1 4.1 3.7 10.6 5.7 14.5 2.5 4.8 6.4 9.7 12.2 15.6 6.9 7 10.1 9.4 17 12.7 4.7 2.3 11.4 4.8 15 5.6 3.6 0.9 10.5 1.6 15.5 1.6 5.6 0 11.8-0.7 16.5-1.9 4.1-1 9.5-2.9 12-4.1 2.5-1.2 16.3-9 30.8-17.3 18.6-10.8 26.2-15.6 25.9-16.7-0.2-0.8-14.9-26.7-32.7-57.5-17.8-30.8-32.9-56.7-33.5-57.6-1.1-1.4-4.6 0.4-28.9 14.5z" />
  </svg>
);

// ─── HELPERS ─────────────────────────────────────────────────────────────────
const toDateString = (d) => {
  if (!d) return "";
  const date = new Date(d);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};
const getInitials = (name) => {
  if (!name) return "??";
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .substring(0, 2)
    .toUpperCase();
};
const avatarColors = [
  "bg-pink-200 text-pink-800",
  "bg-orange-200 text-orange-800",
  "bg-purple-200 text-purple-800",
  "bg-green-200 text-green-800",
  "bg-blue-200 text-blue-800",
  "bg-yellow-200 text-yellow-800",
];

if (typeof document !== "undefined" && !document.getElementById("bday-css")) {
  const s = document.createElement("style");
  s.id = "bday-css";
  s.textContent = `
    @keyframes bdayFloat {
      0%   { transform: translateY(0) rotate(0deg) scale(1);   opacity:0; }
      6%   { opacity:1; }
      85%  { opacity:1; }
      100% { transform: translateY(-1200%) rotate(600deg) scale(0.4); opacity:0; }
    }
    @keyframes bdaySway {
      0%,100% { transform: translateX(0); }
      30%     { transform: translateX(10px); }
      70%     { transform: translateX(-10px); }
    }
    @keyframes bdayBalloonFloat {
      0%   { transform: translateY(0) scale(1);    opacity:0; }
      8%   { opacity:1; }
      85%  { opacity:1; }
      100% { transform: translateY(-1200%) scale(0.6); opacity:0; }
    }
    @keyframes bdayBalloonWobble {
      0%,100% { transform: rotate(-8deg); }
      50%     { transform: rotate(8deg); }
    }
    .bday-p             { position:absolute; pointer-events:none; animation: bdayFloat linear infinite; opacity:0; }
    .bday-pi            { width:100%; height:100%; animation: bdaySway ease-in-out infinite; }
    .bday-balloon       { position:absolute; pointer-events:none; animation: bdayBalloonFloat linear infinite; opacity:0; }
    .bday-balloon-inner { width:100%; height:100%; animation: bdayBalloonWobble ease-in-out infinite; }
  `;
  document.head.appendChild(s);
}

const CONFETTI = [
  { l: "7%", w: 8, h: 14, c: "#F472B6", d: 3.4, del: 0.0, sd: 2.1 },
  { l: "15%", w: 10, h: 10, c: "#60A5FA", d: 2.9, del: 0.6, sd: 1.8 },
  { l: "24%", w: 6, h: 16, c: "#34D399", d: 3.8, del: 1.2, sd: 2.4 },
  { l: "33%", w: 9, h: 9, c: "#FBBF24", d: 2.6, del: 0.3, sd: 1.6 },
  { l: "42%", w: 7, h: 12, c: "#A78BFA", d: 4.0, del: 0.9, sd: 2.7 },
  { l: "51%", w: 11, h: 8, c: "#F87171", d: 2.8, del: 1.5, sd: 2.0 },
  { l: "60%", w: 8, h: 14, c: "#38BDF8", d: 3.5, del: 0.2, sd: 1.9 },
  { l: "69%", w: 6, h: 10, c: "#FB923C", d: 3.1, del: 1.0, sd: 2.3 },
  { l: "78%", w: 10, h: 7, c: "#4ADE80", d: 2.7, del: 1.7, sd: 1.7 },
  { l: "87%", w: 7, h: 13, c: "#E879F9", d: 3.9, del: 2.0, sd: 2.5 },
  { l: "11%", w: 9, h: 9, c: "#FCD34D", d: 2.5, del: 2.3, sd: 1.5 },
  { l: "29%", w: 6, h: 15, c: "#6EE7B7", d: 3.6, del: 0.7, sd: 2.2 },
  { l: "47%", w: 10, h: 8, c: "#93C5FD", d: 3.0, del: 1.4, sd: 1.8 },
  { l: "65%", w: 8, h: 12, c: "#FCA5A5", d: 3.2, del: 0.4, sd: 2.6 },
  { l: "83%", w: 7, h: 7, c: "#C4B5FD", d: 2.4, del: 2.6, sd: 1.4 },
  { l: "20%", w: 5, h: 11, c: "#FDE68A", d: 3.7, del: 0.8, sd: 2.0 },
  { l: "55%", w: 9, h: 6, c: "#6EE7B7", d: 2.6, del: 1.8, sd: 1.6 },
  { l: "92%", w: 6, h: 10, c: "#F472B6", d: 3.3, del: 0.5, sd: 2.3 },
];

const BDAY_BALLOONS = [
  { l: "3%", size: 12, c: "#F472B6", d: 5.2, del: 0.4, wd: 1.6 },
  { l: "19%", size: 10, c: "#60A5FA", d: 4.8, del: 1.1, wd: 2.0 },
  { l: "37%", size: 14, c: "#34D399", d: 5.6, del: 0.0, wd: 1.4 },
  { l: "54%", size: 11, c: "#FBBF24", d: 4.5, del: 1.8, wd: 1.9 },
  { l: "70%", size: 13, c: "#A78BFA", d: 5.0, del: 0.7, wd: 1.7 },
  { l: "84%", size: 10, c: "#F87171", d: 4.7, del: 1.4, wd: 2.1 },
];

const BirthdayConfetti = () => (
  <div
    style={{
      position: "absolute",
      inset: 0,
      overflow: "hidden",
      borderRadius: "inherit",
      pointerEvents: "none",
      zIndex: 0,
    }}
  >
    <div
      style={{
        position: "absolute",
        inset: 0,
        background:
          "linear-gradient(145deg,#fffbfe 0%,#fdf0f8 45%,#f0f5ff 100%)",
      }}
    />

    {/* Confetti pieces */}
    {CONFETTI.map((p, i) => (
      <div
        key={`c${i}`}
        className="bday-p"
        style={{
          left: p.l,
          bottom: "-1px",
          width: p.w,
          height: p.h,
          animationDuration: `${p.d}s`,
          animationDelay: `${p.del}s`,
        }}
      >
        <div
          className="bday-pi"
          style={{
            backgroundColor: p.c,
            borderRadius: p.w === p.h ? "50%" : "2px",
            animationDuration: `${p.sd}s`,
            animationDelay: `${p.del * 0.2}s`,
          }}
        />
      </div>
    ))}

    {/* Birthday balloons — now use celebration-style float + wobble */}
    {BDAY_BALLOONS.map((b, i) => (
      <div
        key={`b${i}`}
        className="bday-balloon"
        style={{
          left: b.l,
          bottom: "-2px",
          width: b.size,
          height: b.size * 1.4,
          animationDuration: `${b.d}s`,
          animationDelay: `${b.del}s`,
        }}
      >
        <div
          className="bday-balloon-inner"
          style={{
            animationDuration: `${b.wd}s`,
            animationDelay: `${b.del * 0.3}s`,
          }}
        >
          {/* Body */}
          <div
            style={{
              width: "100%",
              height: "72%",
              backgroundColor: b.c,
              borderRadius: "50% 50% 45% 45%",
            }}
          />
          {/* Knot */}
          <div
            style={{
              width: "3px",
              height: "3px",
              backgroundColor: b.c,
              borderRadius: "50%",
              margin: "0 auto",
            }}
          />
          {/* String */}
          <div
            style={{
              width: "1px",
              height: b.size * 0.9,
              backgroundColor: `${b.c}88`,
              margin: "0 auto",
            }}
          />
        </div>
      </div>
    ))}
  </div>
);

// ─── WORK ANNIVERSARY STARS ───────────────────────────────────────────────────
if (typeof document !== "undefined" && !document.getElementById("anniv-css")) {
  const s = document.createElement("style");
  s.id = "anniv-css";
  s.textContent = `
    @keyframes annexFloat {
      0%   { transform: translateY(0) rotate(0deg) scale(1);    opacity:0; }
      8%   { opacity:1; }
      85%  { opacity:1; }
      100% { transform: translateY(-1200%) rotate(360deg) scale(0.5); opacity:0; }
    }
    @keyframes annexPulse {
      0%,100% { transform: scale(1); }
      50%     { transform: scale(1.3); }
    }
    .anniv-p  { position:absolute; pointer-events:none; animation: annexFloat linear infinite; opacity:0; }
    .anniv-pi { width:100%; height:100%; animation: annexPulse ease-in-out infinite; }
  `;
  document.head.appendChild(s);
}

const ANNIV_PIECES = [
  { l: "5%", size: 10, shape: "star", c: "#818CF8", d: 3.6, del: 0.0, pd: 1.8 },
  {
    l: "14%",
    size: 8,
    shape: "diamond",
    c: "#C4B5FD",
    d: 2.8,
    del: 0.5,
    pd: 2.2,
  },
  {
    l: "22%",
    size: 12,
    shape: "star",
    c: "#6366F1",
    d: 4.0,
    del: 1.1,
    pd: 1.5,
  },
  {
    l: "31%",
    size: 7,
    shape: "circle",
    c: "#A5B4FC",
    d: 2.6,
    del: 0.3,
    pd: 2.5,
  },
  {
    l: "40%",
    size: 10,
    shape: "star",
    c: "#818CF8",
    d: 3.3,
    del: 0.8,
    pd: 1.9,
  },
  {
    l: "49%",
    size: 9,
    shape: "diamond",
    c: "#DDD6FE",
    d: 2.9,
    del: 1.4,
    pd: 2.1,
  },
  {
    l: "58%",
    size: 11,
    shape: "star",
    c: "#6366F1",
    d: 3.7,
    del: 0.2,
    pd: 1.6,
  },
  {
    l: "67%",
    size: 7,
    shape: "circle",
    c: "#C4B5FD",
    d: 2.7,
    del: 1.0,
    pd: 2.4,
  },
  {
    l: "76%",
    size: 10,
    shape: "star",
    c: "#818CF8",
    d: 3.1,
    del: 1.7,
    pd: 1.7,
  },
  {
    l: "85%",
    size: 8,
    shape: "diamond",
    c: "#A5B4FC",
    d: 3.8,
    del: 2.0,
    pd: 2.0,
  },
  { l: "10%", size: 6, shape: "star", c: "#DDD6FE", d: 2.5, del: 2.2, pd: 2.6 },
  {
    l: "27%",
    size: 9,
    shape: "circle",
    c: "#6366F1",
    d: 3.4,
    del: 0.6,
    pd: 1.8,
  },
  { l: "45%", size: 7, shape: "star", c: "#C4B5FD", d: 2.8, del: 1.3, pd: 2.3 },
  {
    l: "63%",
    size: 11,
    shape: "diamond",
    c: "#818CF8",
    d: 3.9,
    del: 0.4,
    pd: 1.5,
  },
  { l: "90%", size: 8, shape: "star", c: "#A5B4FC", d: 3.2, del: 2.5, pd: 2.0 },
];

const AnniversaryStars = () => (
  <div
    style={{
      position: "absolute",
      inset: 0,
      overflow: "hidden",
      borderRadius: "inherit",
      pointerEvents: "none",
      zIndex: 0,
    }}
  >
    <div
      style={{
        position: "absolute",
        inset: 0,
        background:
          "linear-gradient(145deg,#f5f3ff 0%,#ede9fe 50%,#eef2ff 100%)",
      }}
    />
    {ANNIV_PIECES.map((p, i) => {
      const isStar = p.shape === "star";
      const isDiamond = p.shape === "diamond";
      return (
        <div
          key={i}
          className="anniv-p"
          style={{
            left: p.l,
            bottom: "-2px",
            width: p.size,
            height: p.size,
            animationDuration: `${p.d}s`,
            animationDelay: `${p.del}s`,
          }}
        >
          <div
            className="anniv-pi"
            style={{
              width: "100%",
              height: "100%",
              backgroundColor: isStar ? "transparent" : p.c,
              borderRadius: isDiamond
                ? "0"
                : p.shape === "circle"
                  ? "50%"
                  : "0",
              transform: isDiamond ? "rotate(45deg)" : "none",
              // Star shape via clip-path
              clipPath: isStar
                ? "polygon(50% 0%,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)"
                : "none",
              background: isStar ? p.c : undefined,
              animationDuration: `${p.pd}s`,
              animationDelay: `${p.del * 0.5}s`,
            }}
          />
        </div>
      );
    })}
  </div>
);

// ─── CELEBRATION BALLOONS ─────────────────────────────────────────────────────
if (typeof document !== "undefined" && !document.getElementById("celeb-css")) {
  const s = document.createElement("style");
  s.id = "celeb-css";
  s.textContent = `
    @keyframes celebFloat {
      0%   { transform: translateY(0) scale(1);    opacity:0; }
      8%   { opacity:1; }
      85%  { opacity:1; }
      100% { transform: translateY(-1200%) scale(0.6); opacity:0; }
    }
    @keyframes celebWobble {
      0%,100% { transform: rotate(-8deg); }
      50%     { transform: rotate(8deg); }
    }
    @keyframes celebStream {
      0%   { transform: translateY(0) scaleX(1);   opacity:0.7; }
      100% { transform: translateY(-800%) scaleX(1.5); opacity:0; }
    }
    .celeb-p  { position:absolute; pointer-events:none; animation: celebFloat linear infinite; opacity:0; }
    .celeb-pi { width:100%; height:100%; animation: celebWobble ease-in-out infinite; }
    .celeb-st { position:absolute; width:1px; animation: celebStream linear infinite; transform-origin: top; }
  `;
  document.head.appendChild(s);
}

const BALLOONS = [
  { l: "6%", size: 16, c: "#FCA5A5", d: 4.2, del: 0.0, wd: 1.8 },
  { l: "16%", size: 14, c: "#FDE68A", d: 3.5, del: 0.7, wd: 2.2 },
  { l: "26%", size: 18, c: "#86EFAC", d: 4.8, del: 1.3, wd: 1.6 },
  { l: "36%", size: 13, c: "#93C5FD", d: 3.8, del: 0.4, wd: 2.4 },
  { l: "46%", size: 16, c: "#F9A8D4", d: 4.0, del: 1.0, wd: 1.9 },
  { l: "56%", size: 15, c: "#FCA5A5", d: 3.3, del: 0.2, wd: 2.1 },
  { l: "66%", size: 17, c: "#C4B5FD", d: 4.5, del: 1.6, wd: 1.7 },
  { l: "76%", size: 14, c: "#6EE7B7", d: 3.7, del: 0.9, wd: 2.3 },
  { l: "86%", size: 15, c: "#FDE68A", d: 4.1, del: 2.1, wd: 2.0 },
  { l: "11%", size: 13, c: "#93C5FD", d: 3.6, del: 1.9, wd: 1.8 },
  { l: "32%", size: 16, c: "#F9A8D4", d: 4.3, del: 0.6, wd: 2.5 },
  { l: "52%", size: 14, c: "#86EFAC", d: 3.9, del: 1.2, wd: 1.5 },
  { l: "72%", size: 17, c: "#FCA5A5", d: 4.6, del: 0.3, wd: 2.2 },
  { l: "91%", size: 13, c: "#C4B5FD", d: 3.4, del: 2.4, wd: 1.9 },
];

const CelebrationBalloons = () => (
  <div
    style={{
      position: "absolute",
      inset: 0,
      overflow: "hidden",
      borderRadius: "inherit",
      pointerEvents: "none",
      zIndex: 0,
    }}
  >
    <div
      style={{
        position: "absolute",
        inset: 0,
        background:
          "linear-gradient(145deg,#fff7ed 0%,#ffedd5 45%,#fef3c7 100%)",
      }}
    />
    {BALLOONS.map((b, i) => (
      <div
        key={i}
        className="celeb-p"
        style={{
          left: b.l,
          bottom: "-2px",
          width: b.size,
          height: b.size * 1.2,
          animationDuration: `${b.d}s`,
          animationDelay: `${b.del}s`,
        }}
      >
        <div
          className="celeb-pi"
          style={{
            animationDuration: `${b.wd}s`,
            animationDelay: `${b.del * 0.4}s`,
          }}
        >
          {/* Balloon body */}
          <div
            style={{
              width: "100%",
              height: "85%",
              backgroundColor: b.c,
              borderRadius: "50% 50% 45% 45%",
            }}
          />
          {/* Balloon knot */}
          <div
            style={{
              width: "3px",
              height: "3px",
              backgroundColor: b.c,
              borderRadius: "50%",
              margin: "0 auto",
            }}
          />
          {/* String */}
          <div
            style={{
              width: "1px",
              height: b.size * 0.8,
              backgroundColor: `${b.c}99`,
              margin: "0 auto",
            }}
          />
        </div>
      </div>
    ))}
  </div>
);

// ─── OCCASION STYLE (module-level, stable reference) ─────────────────────────
const getOccasionStyle = (occasion) => {
  switch (occasion) {
    case "Birthday":
      return {
        bg: "transparent",
        accent: "#EC4899",
        soft: "#FCE7F3",
        icon: "🎂",
        label: "Birthday",
      };
    case "Work Anniversary":
      return {
        bg: "transparent",
        accent: "#6366F1",
        soft: "#EEF2FF",
        icon: "🏆",
        label: "Work Anniversary",
      };
    case "Holiday":
      return {
        bg: "linear-gradient(135deg,#F0F8FF,#E4F0FF)",
        accent: "#3B82F6",
        soft: "#EFF6FF",
        icon: "🌟",
        label: "Holiday",
      };
    case "Special Day":
      return {
        bg: "linear-gradient(135deg,#F5F0FF,#EDE4FF)",
        accent: "#8B5CF6",
        soft: "#F5F3FF",
        icon: "💜",
        label: "Special Day",
      };
    case "Celebration":
      return {
        bg: "transparent",
        accent: "#F97316",
        soft: "#FFF7ED",
        icon: "🎉",
        label: "Celebration",
      };
    default:
      return {
        bg: "linear-gradient(135deg,#FFFBF0,#FFF3D6)",
        accent: "#EAB308",
        soft: "#FEFCE8",
        icon: "✨",
        label: "Event",
      };
  }
};

// ─── INLINE DATE PICKER (CUSTOM ANIMATED) ──────────────────────────────────────
const DP_MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const DP_MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];
const DP_DAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

const formatDisplayDDMMYYYY = (date) => {
  const d = new Date(date);
  if (isNaN(d.getTime())) return "";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
};

const DatePickerInline = ({ value, onChange }) => {
  const safeVal = value instanceof Date && !isNaN(value.getTime()) ? value : new Date();
  const inputVal = toDateString(safeVal);
  const today = new Date();
  const todayStr = toDateString(today);
  const isTodaySelected = inputVal === todayStr;

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(safeVal.getFullYear());
  const [viewMonth, setViewMonth] = useState(safeVal.getMonth());
  const [mode, setMode] = useState("days"); // "days" | "months"
  const [slideDir, setSlideDir] = useState("none"); // "none" | "prev" | "next"
  const [animKey, setAnimKey] = useState(0);
  const [pos, setPos] = useState({ top: 0, left: 0, placement: "bottom" });

  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  const updatePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popW = 264;
    const popH = 312;
    const gap = 6;
    const spaceBelow = window.innerHeight - rect.bottom;
    const placement = spaceBelow < popH + gap && rect.top > popH + gap ? "top" : "bottom";
    const top = placement === "bottom" ? rect.bottom + gap : rect.top - popH - gap;
    let left = rect.right - popW;
    if (left < 8) left = 8;
    if (left + popW > window.innerWidth - 8) left = window.innerWidth - popW - 8;
    setPos({ top, left, placement });
  };

  useEffect(() => {
    if (!open) return;
    setViewYear(safeVal.getFullYear());
    setViewMonth(safeVal.getMonth());
    setMode("days");
    setSlideDir("none");
    updatePosition();

    const handleClickOutside = (e) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target) &&
        triggerRef.current &&
        !triggerRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    const handleScrollOrResize = () => updatePosition();

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleScrollOrResize);
    window.addEventListener("scroll", handleScrollOrResize, true);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("scroll", handleScrollOrResize, true);
    };
  }, [open]);

  const goMonth = (delta) => {
    setSlideDir(delta > 0 ? "next" : "prev");
    setAnimKey((k) => k + 1);
    let m = viewMonth + delta;
    let y = viewYear;
    if (m < 0) {
      m = 11;
      y -= 1;
    } else if (m > 11) {
      m = 0;
      y += 1;
    }
    setViewMonth(m);
    setViewYear(y);
  };

  const cells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrev = new Date(viewYear, viewMonth, 0).getDate();
    const arr = [];
    for (let i = firstDay - 1; i >= 0; i--) {
      arr.push({
        date: new Date(viewYear, viewMonth - 1, daysInPrev - i),
        inMonth: false,
      });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      arr.push({
        date: new Date(viewYear, viewMonth, d),
        inMonth: true,
      });
    }
    let nextDay = 1;
    while (arr.length < 42) {
      arr.push({
        date: new Date(viewYear, viewMonth + 1, nextDay++),
        inMonth: false,
      });
    }
    return arr;
  }, [viewYear, viewMonth]);

  const handleSelectDate = (dateObj) => {
    onChange(new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate()));
    setOpen(false);
  };

  return (
    <div style={{ display: "flex", alignItems: "center", gap: "0.3vw" }}>
      <style>{`
        @keyframes dpPopInDown {
          from { opacity: 0; transform: translateY(-6px) scale(0.96); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes dpPopInUp {
          from { opacity: 0; transform: translateY(6px) scale(0.96); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes dpSlideFromRight {
          from { opacity: 0; transform: translateX(14px); }
          to { opacity: 1; transform: translateX(0); }
        }
        @keyframes dpSlideFromLeft {
          from { opacity: 0; transform: translateX(-14px); }
          to { opacity: 1; transform: translateX(0); }
        }
      `}</style>
      {!isTodaySelected && (
        <button
          type="button"
          onClick={() => onChange(new Date())}
          style={{
            fontSize: "0.6vw",
            padding: "0.12vw 0.4vw",
            borderRadius: "0.6vw",
            border: "none",
            background: "#DBEAFE",
            color: "#1D4ED8",
            cursor: "pointer",
            fontWeight: "600",
            transition: "all 0.15s ease",
          }}
          className="hover:bg-blue-200 active:scale-95"
        >
          Today
        </button>
      )}
      <button
        type="button"
        title="Previous day"
        onClick={() => {
          const d = new Date(safeVal);
          d.setDate(d.getDate() - 1);
          onChange(d);
        }}
        style={{
          width: "1.5vw",
          height: "1.5vw",
          minWidth: "22px",
          minHeight: "22px",
          padding: 0,
          boxSizing: "border-box",
          borderRadius: "0.3vw",
          border: "0.05vw solid #E5E7EB",
          background: "#F9FAFB",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transition: "all 0.15s ease",
          flexShrink: 0,
        }}
        className="hover:bg-gray-100 hover:border-gray-300 active:scale-90"
      >
        <ChevronLeftIcon className="w-[0.65vw] h-[0.65vw] min-w-[10px] min-h-[10px] text-gray-500" />
      </button>

      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label="Select date"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "0.38vw",
          height: "1.5vw",
          minHeight: "22px",
          boxSizing: "border-box",
          fontSize: "0.65vw",
          lineHeight: 1,
          border: open ? "0.06vw solid #3B82F6" : "0.05vw solid #E5E7EB",
          boxShadow: open ? "0 0 0 2px rgba(59,130,246,0.18)" : "none",
          borderRadius: "0.3vw",
          padding: "0 0.45vw",
          color: isTodaySelected ? "#2563EB" : "#374151",
          fontWeight: isTodaySelected ? "600" : "500",
          background: "white",
          cursor: "pointer",
          outline: "none",
          transition: "all 0.18s ease",
          whiteSpace: "nowrap",
          flexShrink: 0,
        }}
        className="hover:border-gray-300"
      >
        <span>{formatDisplayDDMMYYYY(safeVal)}</span>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            width: "0.72vw",
            height: "0.72vw",
            minWidth: "11px",
            minHeight: "11px",
            color: open ? "#2563EB" : "#6B7280",
            transition: "transform 0.2s ease, color 0.2s ease",
            transform: open ? "scale(1.08)" : "scale(1)",
            flexShrink: 0,
          }}
        >
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      </button>

      <button
        type="button"
        title="Next day"
        onClick={() => {
          const d = new Date(safeVal);
          d.setDate(d.getDate() + 1);
          onChange(d);
        }}
        style={{
          width: "1.5vw",
          height: "1.5vw",
          minWidth: "22px",
          minHeight: "22px",
          padding: 0,
          boxSizing: "border-box",
          borderRadius: "0.3vw",
          border: "0.05vw solid #E5E7EB",
          background: "#F9FAFB",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transition: "all 0.15s ease",
          flexShrink: 0,
        }}
        className="hover:bg-gray-100 hover:border-gray-300 active:scale-90"
      >
        <ChevronRightIcon className="w-[0.65vw] h-[0.65vw] min-w-[10px] min-h-[10px] text-gray-500" />
      </button>

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            style={{
              position: "fixed",
              top: pos.top,
              left: pos.left,
              width: 264,
              zIndex: 9999,
              background: "#FFFFFF",
              border: "1px solid #D1D5DB",
              borderRadius: 12,
              boxShadow: "0 16px 38px rgba(15, 23, 42, 0.14), 0 4px 12px rgba(15, 23, 42, 0.06)",
              padding: 12,
              animation: `${pos.placement === "bottom" ? "dpPopInDown" : "dpPopInUp"} 0.18s cubic-bezier(0.16, 1, 0.3, 1)`,
              userSelect: "none",
            }}
          >
            {/* Header */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
              <button
                type="button"
                onClick={() => setMode((m) => (m === "days" ? "months" : "days"))}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                  fontSize: 13,
                  fontWeight: 600,
                  color: "#111827",
                  background: "transparent",
                  border: "none",
                  borderRadius: 6,
                  padding: "4px 6px",
                  cursor: "pointer",
                  transition: "background 0.15s ease",
                }}
                className="hover:bg-gray-100"
              >
                <span>{mode === "days" ? `${DP_MONTHS[viewMonth]} ${viewYear}` : `${viewYear}`}</span>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{
                    width: 12,
                    height: 12,
                    color: "#6B7280",
                    transform: mode === "months" ? "rotate(180deg)" : "rotate(0deg)",
                    transition: "transform 0.2s ease",
                  }}
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>

              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <button
                  type="button"
                  title={mode === "days" ? "Previous month" : "Previous year"}
                  onClick={() => (mode === "days" ? goMonth(-1) : setViewYear((y) => y - 1))}
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 6,
                    border: "1px solid transparent",
                    background: "#F9FAFB",
                    color: "#4B5563",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                  }}
                  className="hover:bg-gray-100 hover:border-gray-200 active:scale-90"
                >
                  <ChevronLeftIcon className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title={mode === "days" ? "Next month" : "Next year"}
                  onClick={() => (mode === "days" ? goMonth(1) : setViewYear((y) => y + 1))}
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 6,
                    border: "1px solid transparent",
                    background: "#F9FAFB",
                    color: "#4B5563",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                  }}
                  className="hover:bg-gray-100 hover:border-gray-200 active:scale-90"
                >
                  <ChevronRightIcon className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {mode === "days" ? (
              <>
                {/* Weekday headers */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", marginBottom: 4 }}>
                  {DP_DAYS.map((d) => (
                    <div
                      key={d}
                      style={{
                        textAlign: "center",
                        fontSize: 11,
                        fontWeight: 600,
                        color: "#6B7280",
                        padding: "3px 0",
                      }}
                    >
                      {d}
                    </div>
                  ))}
                </div>

                {/* Days grid with slide animation */}
                <div
                  key={animKey}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(7, 1fr)",
                    gap: 2,
                    animation:
                      slideDir === "next"
                        ? "dpSlideFromRight 0.2s cubic-bezier(0.16, 1, 0.3, 1)"
                        : slideDir === "prev"
                        ? "dpSlideFromLeft 0.2s cubic-bezier(0.16, 1, 0.3, 1)"
                        : "none",
                  }}
                >
                  {cells.map((cell, idx) => {
                    const cStr = toDateString(cell.date);
                    const isSelected = cStr === inputVal;
                    const isToday = cStr === todayStr;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSelectDate(cell.date)}
                        style={{
                          height: 30,
                          borderRadius: 7,
                          border: isToday && !isSelected ? "1px solid #93C5FD" : "1px solid transparent",
                          background: isSelected ? "#2563EB" : isToday ? "#EFF6FF" : "transparent",
                          color: isSelected
                            ? "#FFFFFF"
                            : isToday
                            ? "#1D4ED8"
                            : cell.inMonth
                            ? "#1F2937"
                            : "#9CA3AF",
                          fontSize: 12,
                          fontWeight: isSelected || isToday ? 600 : 400,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          transition: "all 0.14s ease",
                          boxShadow: isSelected ? "0 2px 6px rgba(37,99,235,0.35)" : "none",
                        }}
                        className={isSelected ? "hover:bg-blue-700" : "hover:bg-gray-100 active:scale-90"}
                      >
                        {cell.date.getDate()}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              /* Month picker grid */
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, 1fr)",
                  gap: 6,
                  padding: "6px 0",
                  animation: "dpPopInDown 0.16s ease",
                }}
              >
                {DP_MONTHS_SHORT.map((mName, idx) => {
                  const isCurrentView = idx === viewMonth;
                  return (
                    <button
                      key={mName}
                      type="button"
                      onClick={() => {
                        setViewMonth(idx);
                        setMode("days");
                        setSlideDir("none");
                      }}
                      style={{
                        height: 36,
                        borderRadius: 8,
                        border: isCurrentView ? "1px solid #2563EB" : "1px solid #E5E7EB",
                        background: isCurrentView ? "#2563EB" : "#F9FAFB",
                        color: isCurrentView ? "#FFFFFF" : "#374151",
                        fontSize: 12,
                        fontWeight: isCurrentView ? 600 : 500,
                        cursor: "pointer",
                        transition: "all 0.15s ease",
                      }}
                      className={isCurrentView ? "" : "hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700"}
                    >
                      {mName}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Footer */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginTop: 10,
                paddingTop: 8,
                borderTop: "1px solid #F3F4F6",
              }}
            >
              <button
                type="button"
                onClick={() => setOpen(false)}
                style={{
                  fontSize: 11.5,
                  fontWeight: 500,
                  color: "#6B7280",
                  background: "transparent",
                  border: "none",
                  padding: "3px 6px",
                  borderRadius: 5,
                  cursor: "pointer",
                  transition: "color 0.15s ease",
                }}
                className="hover:text-gray-900 hover:bg-gray-100"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => handleSelectDate(new Date())}
                style={{
                  fontSize: 11.5,
                  fontWeight: 600,
                  color: "#2563EB",
                  background: "#EFF6FF",
                  border: "none",
                  padding: "3px 9px",
                  borderRadius: 5,
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                }}
                className="hover:bg-blue-100 active:scale-95"
              >
                Today
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

// ─── STAT CARD ───────────────────────────────────────────────────────────────
const statsDataConfig = [
  {
    type: "employees",
    title: "Total Employees",
    color: "text-black",
    icon: "solar:users-group-rounded-linear",
    iconColor: "text-gray-600",
  },
  {
    type: "overall",
    title: "Total Projects",
    color: "text-black",
    icon: "solar:folder-with-files-linear",
    iconColor: "text-gray-600",
  },
  {
    type: "completed",
    title: "Completed",
    color: "text-green-500",
    icon: "solar:clipboard-check-linear",
    iconColor: "text-green-500",
  },
  {
    type: "hold",
    title: "On Hold",
    color: "text-orange-500",
    icon: "mdi:pause-octagon-outline",
    iconColor: "text-orange-500",
  },
  {
    type: "ongoing",
    title: "Ongoing",
    color: "text-indigo-500",
    icon: "mdi:progress-clock",
    iconColor: "text-indigo-500",
  },
  {
    type: "delayed",
    title: "Delayed",
    color: "text-yellow-500",
    icon: "solar:alarm-sleep-linear",
    iconColor: "text-yellow-500",
  },
  {
    type: "overdue",
    title: "Overdue",
    color: "text-red-500",
    icon: "solar:danger-triangle-linear",
    iconColor: "text-red-500",
  },
];
const StatCard = ({ value, label, color, icon, iconColor, animationDelay = "0s" }) => (
  <div
    className="group bg-white rounded-lg shadow-sm hover:shadow-md hover:-translate-y-[0.15vw] transition-all duration-300 ease-out flex flex-col justify-center px-[0.8vw] py-[0.7vw] gap-[0.5vw] w-[13.7%] h-full kpi-card-in cursor-default"
    style={{ animationDelay }}
  >
    <div className="flex items-center justify-between">
      <span className={`text-[1.2vw] font-semibold ${color}`}>{value}</span>
      <IconifyIcon
        icon={icon}
        className={`w-[1.6vw] h-[1.6vw] ${iconColor} transition-transform duration-300 ease-out group-hover:scale-[1.35]`}
      />
    </div>
    <p className="text-[0.85vw] text-gray-700">{label}</p>
  </div>
);

// ─── TODAY TASKS CARD ─────────────────────────────────────────────────────────
const TodayTasksCard = ({
  loading,
  apiBaseUrl,
  unscheduledTask = [],
  dayTask = [],
  employees = [],
  allEmployees = [],
  approvedLeaves = [],
  assignedEmployeeIds = [],
  onRefreshTasks,
}) => {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { notify } = useNotification();
  const [todaysWorkItems, setTodaysWorkItems] = useState([]);
  const [employeeCache, setEmployeeCache] = useState({});
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [imageErrors, setImageErrors] = useState({});
  const tooltipRef = useRef(null);
  const [tooltipItem, setTooltipItem] = useState(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [hoveredCardId, setHoveredCardId] = useState(null);
  const [processingLeaveEmpId, setProcessingLeaveEmpId] = useState(null);
  const [activeTaskTab, setActiveTaskTab] = useState("dailyPlan"); // "dailyPlan" | "deadlines"
  const [deadlineDate, setDeadlineDate] = useState(() => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  });
  const [deadlineItems, setDeadlineItems] = useState([]);
  const [loadingDeadlines, setLoadingDeadlines] = useState(false);
  const [deadlineSearch, setDeadlineSearch] = useState("");
  const [deadlineDepartmentFilter, setDeadlineDepartmentFilter] = useState("all");
  const [deadlineEmployeeFilter, setDeadlineEmployeeFilter] = useState("all");
  const [showDeadlineFilterDropdown, setShowDeadlineFilterDropdown] = useState(false);
  const [collapsedDepts, setCollapsedDepts] = useState({});
  const deadlineFilterDropdownRef = useRef(null);

  // Check if current user is Team Head or Project Head (or Admin/Management/SBU/MD)
  const userAuthInfo = useMemo(() => {
    try {
      const stored = sessionStorage.getItem("user") || localStorage.getItem("user");
      if (!stored) return { isHead: false, empId: "" };
      const user = JSON.parse(stored);
      const designation = (user.designation || user.role || user.userRole || "").trim().toLowerCase();
      const teamHeadVal = user.teamHead ?? user.team_head ?? user.isTeamHead ?? user.teamhead;
      const isTeamHead =
        teamHeadVal === true ||
        teamHeadVal === 1 ||
        teamHeadVal === "1" ||
        teamHeadVal === "true";
      const isProjectHead = designation === "project head" || designation.includes("project head");
      const isAdminOrMgmt =
        designation === "admin" ||
        designation === "management" ||
        designation === "sbu" ||
        designation === "md" ||
        designation.includes("admin") ||
        designation.includes("management");
      const empId =
        user.userName ||
        user.employeeId ||
        user.employee_id ||
        user.id ||
        "";
      return { isHead: isTeamHead || isProjectHead || isAdminOrMgmt, empId };
    } catch {
      return { isHead: false, empId: "" };
    }
  }, []);

  const canManageLeave = userAuthInfo.isHead;

  // Fetch deadline tasks
  useEffect(() => {
    let isCancelled = false;
    const fetchDeadlines = async () => {
      setLoadingDeadlines(true);
      try {
        const queryParams = new URLSearchParams({
          date: deadlineDate,
          isHead: userAuthInfo.isHead ? "true" : "false",
          ...(userAuthInfo.empId ? { employeeId: userAuthInfo.empId } : {}),
        });
        const res = await fetch(`${apiBaseUrl}/tasks/deadline-tasks?${queryParams.toString()}`);
        if (!res.ok) throw new Error("Failed to fetch deadlines");
        const json = await res.json();
        if (!isCancelled && json.success) {
          setDeadlineItems(json.data || []);
        }
      } catch (err) {
        if (!isCancelled) {
          console.error("Error loading deadlines:", err);
          setDeadlineItems([]);
        }
      } finally {
        if (!isCancelled) setLoadingDeadlines(false);
      }
    };

    fetchDeadlines();
    return () => {
      isCancelled = true;
    };
  }, [apiBaseUrl, deadlineDate, userAuthInfo.isHead, userAuthInfo.empId]);

  // Close deadline filter dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        deadlineFilterDropdownRef.current &&
        !deadlineFilterDropdownRef.current.contains(e.target)
      ) {
        setShowDeadlineFilterDropdown(false);
      }
    };
    if (showDeadlineFilterDropdown) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showDeadlineFilterDropdown]);

  const handleMarkAsLeave = async (item, e) => {
    e.stopPropagation();
    const empId = item.employeeId;
    const empName = item.employeeName || empId;
    const today = new Date().toLocaleDateString("en-GB");

    const confirmed = await confirm({
      type: "warning",
      title: "Mark as Leave",
      message: `Are you sure you want to mark ${empName} (${empId}) as on leave for today (${today})?`,
      confirmText: "Yes, Mark Leave",
      cancelText: "Cancel",
    });

    if (!confirmed) return;

    try {
      setProcessingLeaveEmpId(empId);
      const stored = sessionStorage.getItem("user") || localStorage.getItem("user");
      const user = stored ? JSON.parse(stored) : {};
      const updatedBy = user.employeeName || user.name || user.userName || "Team/Project Head";

      const res = await fetch(`${apiBaseUrl}/tasks/dashboard/mark-leave`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: empId,
          reason: "Marked as Leave by Team/Project Head from Dashboard",
          updatedBy,
        }),
      });

      const data = await res.json();
      if (data.success) {
        if (notify) {
          notify({
            title: "Success",
            message: `${empName} marked as on leave for today`,
          });
        }
        if (onRefreshTasks) onRefreshTasks();
      } else {
        if (notify) {
          notify({
            title: "Error",
            message: data.message || "Failed to mark as leave",
          });
        }
      }
    } catch (err) {
      if (notify) {
        notify({
          title: "Error",
          message: "Network error while marking leave",
        });
      }
    } finally {
      setProcessingLeaveEmpId(null);
    }
  };

  const handleRemoveLeave = async (item, e) => {
    e.stopPropagation();
    const empId = item.employeeId;
    const empName = item.employeeName || empId;
    const today = new Date().toLocaleDateString("en-GB");

    const confirmed = await confirm({
      type: "danger",
      title: "Remove Leave",
      message: `Are you sure you want to remove leave for ${empName} (${empId}) for today (${today})?`,
      confirmText: "Yes, Remove Leave",
      cancelText: "Cancel",
    });

    if (!confirmed) return;

    try {
      setProcessingLeaveEmpId(empId);
      const res = await fetch(`${apiBaseUrl}/tasks/dashboard/remove-leave`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: empId,
          leaveId: item.leaveId || null,
        }),
      });

      const data = await res.json();
      if (data.success) {
        if (notify) {
          notify({
            title: "Success",
            message: `Leave removed for ${empName}`,
          });
        }
        if (onRefreshTasks) onRefreshTasks();
      } else {
        if (notify) {
          notify({
            title: "Error",
            message: data.message || "Failed to remove leave",
          });
        }
      }
    } catch (err) {
      if (notify) {
        notify({
          title: "Error",
          message: "Network error while removing leave",
        });
      }
    } finally {
      setProcessingLeaveEmpId(null);
    }
  };

  const allEmpMap = useMemo(() => {
    const map = new Map();
    const source = allEmployees.length > 0 ? allEmployees : employees;
    (source || []).forEach((e) => {
      const id = e.employee_id?.toString() || e.employeeId?.toString() || e._id?.toString();
      if (id) {
        map.set(id, e);
        map.set(id.toLowerCase(), e);
      }
      if (e.intern_id) {
        const iid = e.intern_id.toString().trim();
        map.set(iid, e);
        map.set(iid.toLowerCase(), e);
      }
      if (e.internId) {
        const iid = e.internId.toString().trim();
        map.set(iid, e);
        map.set(iid.toLowerCase(), e);
      }
    });
    return map;
  }, [allEmployees, employees]);

  const resolveAvatarUrl = (path) => {
    if (!path) return null;
    if (path.startsWith("http://") || path.startsWith("https://") || path.startsWith("data:")) {
      return path;
    }
    const cleanPath = path.startsWith("/api/") ? path.slice(4) : path;
    const base1 = (import.meta.env.VITE_API_BASE_URL1 || "").replace(/\/+$/, "");
    const base = (apiBaseUrl || "").replace(/\/api\/?$/, "");
    const root = base1 || base || "";
    return `${root}${cleanPath.startsWith("/") ? "" : "/"}${cleanPath}`;
  };

  const fetchEmployeeData = async (employeeId) => {
    if (!employeeId) return null;
    const strId = employeeId.toString().trim();
    if (employeeCache[strId]) return employeeCache[strId];
    if (employeeCache[strId.toLowerCase()]) return employeeCache[strId.toLowerCase()];
    const local = allEmpMap.get(strId) || allEmpMap.get(strId.toLowerCase());
    if (local) {
      const norm = {
        employeeName: local.employee_name || local.employeeName,
        profile: local.profile_url || local.profile || null,
        employee_id: local.employee_id || local.employeeId,
        intern_id: local.intern_id || local.internId,
      };
      setEmployeeCache((p) => ({ ...p, [strId]: norm, [strId.toLowerCase()]: norm }));
      return norm;
    }
    try {
      const r = await fetch(`${apiBaseUrl}/employeeRegister/${employeeId}`);
      if (!r.ok) return null;
      const d = await r.json();
      const emp = d?.employee || d?.data || d;
      if (emp) {
        const norm = {
          employeeName: emp.employeeName || emp.employee_name,
          profile: emp.profile || emp.profile_url || null,
          employee_id: emp.employeeId || emp.employee_id,
          intern_id: emp.internId || emp.intern_id,
        };
        setEmployeeCache((p) => ({ ...p, [strId]: norm, [strId.toLowerCase()]: norm }));
        return norm;
      }
      return null;
    } catch {
      return null;
    }
  };

  const getTypeLabel = (type) => {
    switch (type) {
      case "dayTask":
        return "Task";
      case "activity":
        return "Activity";
      case "unscheduled":
        return "Unscheduled";
      case "leave":
        return "Leave";
      case "noTask":
        return "No Task Available";
      case "notStarted":
        return "Not Started";
      default:
        return "Task";
    }
  };

  useEffect(() => {
    const load = async () => {
      if (loading) {
        setTodaysWorkItems([]);
        return;
      }
      const items = [],
        withReports = new Set();

      const markReported = (rawEmpId) => {
        if (!rawEmpId) return;
        const cleanId = rawEmpId.toString().trim();
        withReports.add(cleanId);
        const emp = allEmpMap.get(cleanId);
        if (emp) {
          if (emp.employee_id) withReports.add(emp.employee_id.toString().trim());
          if (emp.intern_id) withReports.add(emp.intern_id.toString().trim());
          if (emp.internId) withReports.add(emp.internId.toString().trim());
        }
      };

      (dayTask || []).forEach((day) => {
        markReported(day.employeeID);
        items.push({
          id: day._id?.$oid || day._id?.toString() || Math.random(),
          type: day.activityId ? "activity" : "dayTask",
          priority: 1,
          taskName: day.taskDetails?.taskName || "Day Report",
          activityName: day.activityDetails?.activityName || null,
          description:
            day.activityDetails?.description ||
            day.taskDetails?.description ||
            "",
          employeeId: day.employeeID,
          projectName: day.projectName || "",
          startDate: day.startDate || "",
          startTime: day.startTime || "",
          endDate: day.endDate || new Date().toISOString().split("T")[0],
          endTime: day.endTime || "",
          hasReport: Boolean(day.hasReport),
          percentage:
            day.hasReport && typeof day.percentage === "number"
              ? day.percentage
              : null,
          status: day.hasReport
            ? day.status === "Under Review"
              ? "Under Review"
              : day.percentage >= 100
                ? "Completed"
                : day.status || "In Progress"
            : null,
          startedAt: day.createdAt || null,
          reportedAt: day.hasReport ? day.reportedAt || null : null,
        });
      });

      (unscheduledTask || []).forEach((u) => {
        markReported(u.employeeID);
        items.push({
          id: u._id?.$oid || Math.random(),
          type: "unscheduled",
          priority: 2,
          taskName: u.taskName || "Unscheduled Task",
          activityName: null,
          description: u.reports || u.outcomes || "",
          employeeId: u.employeeID,
          projectName: u.projectName || "",
          startDate: "",
          startTime: u.startTime || "",
          endDate: new Date().toISOString().split("T")[0],
          endTime: u.endTime || "",
          status: u.status || "In Progress",
          reportedAt: u.createdAt || null,
        });
      });

      const approvedLeaveMap = new Map();
      (approvedLeaves || []).forEach((l) => {
        if (l.employee_id) {
          approvedLeaveMap.set(l.employee_id?.toString(), l);
        }
      });

      const assignedSet = new Set(
        (assignedEmployeeIds || []).map((id) => (id ? id.toString().trim() : ""))
      );

      (employees || []).forEach((emp) => {
        const empId =
          emp.employee_id?.toString() || emp._id?.$oid || emp._id?.toString();
        const internId = emp.intern_id?.toString() || emp.internId?.toString();
        const hasReport = withReports.has(empId) || (internId && withReports.has(internId));

        if (!hasReport) {
          const leaveInfo = approvedLeaveMap.get(empId) || (internId ? approvedLeaveMap.get(internId) : null);
          if (leaveInfo) {
            const isDashboardMarked =
              leaveInfo.team_head_remark === "DASHBOARD_HEAD_MARK" ||
              leaveInfo.management_remark === "DASHBOARD_HEAD_MARK" ||
              (leaveInfo.reason && leaveInfo.reason.includes("Marked as Leave by Team/Project Head"));

            items.push({
              id: `leave-${empId}`,
              type: "leave",
              priority: 0,
              taskName: "On Leave",
              activityName: null,
              description: leaveInfo.reason
                ? `Leave Approved: ${leaveInfo.reason}`
                : `Leave Approved (${leaveInfo.leave_type || "Leave"})`,
              employeeId: empId,
              projectName: "",
              startDate: leaveInfo.from_date || "",
              startTime: "",
              endDate: leaveInfo.to_date || new Date().toISOString().split("T")[0],
              endTime: "",
              status: "Leave",
              leaveId: leaveInfo.id || null,
              isDashboardMarked: Boolean(isDashboardMarked),
            });
          } else {
            const hasAssignedTask =
              (empId && assignedSet.has(empId.trim())) ||
              (internId && assignedSet.has(internId.trim()));

            if (hasAssignedTask) {
              items.push({
                id: `not-started-${empId}`,
                type: "notStarted",
                priority: 1,
                taskName: "Not started yet !",
                activityName: null,
                description: "Task assigned but not started today",
                employeeId: empId,
                projectName: "",
                startDate: "",
                startTime: "",
                endDate: new Date().toISOString().split("T")[0],
                endTime: "",
                status: "Not Started",
              });
            } else {
              items.push({
                id: `no-task-${empId}`,
                type: "noTask",
                priority: 0,
                taskName: "No Task Available",
                activityName: null,
                description: "No tasks allocated for this employee",
                employeeId: empId,
                projectName: "",
                startDate: "",
                startTime: "",
                endDate: new Date().toISOString().split("T")[0],
                endTime: "",
                status: "No Task",
              });
            }
          }
        }
      });

      items.sort((a, b) => a.priority - b.priority);
      if (!items.length) {
        setTodaysWorkItems([]);
        return;
      }

      setLoadingEmployees(true);
      const display = await Promise.all(
        items.map(async (item, idx) => {
          const emp = await fetchEmployeeData(item.employeeId);
          let fmtStart = "";
          if (item.startDate) {
            try {
              fmtStart = new Date(item.startDate)
                .toLocaleDateString("en-GB", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                })
                .replace(/\//g, "-");
            } catch (_) {
              fmtStart = item.startDate;
            }
          }

          let fmtEnd = "";
          if (item.endDate) {
            try {
              fmtEnd = new Date(item.endDate)
                .toLocaleDateString("en-GB", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                })
                .replace(/\//g, "-");
            } catch (_) {
              fmtEnd = item.endDate;
            }
          }

          return {
            ...item,
            employeeName: emp
              ? emp.employeeName || emp.employee_name || "Unassigned"
              : "Unassigned",
            startDate: fmtStart,
            endDate: fmtEnd,
            avatar:
              emp && (emp.profile || emp.profile_url)
                ? resolveAvatarUrl(emp.profile || emp.profile_url)
                : null,
            initials: emp
              ? getInitials(emp.employeeName || emp.employee_name)
              : "?",
            color: avatarColors[idx % avatarColors.length],
            isActivity: item.type === "activity",
          };
        }),
      );

      const getItemTimestamp = (item) => {
        if (item.reportedAt) {
          const t = new Date(item.reportedAt).getTime();
          if (!isNaN(t) && t > 0) return t;
        }
        if (item.startTime) {
          try {
            const match = item.startTime.match(
              /(\d+):(\d+)(?::(\d+))?\s*(AM|PM)?/i,
            );
            if (match) {
              let hours = parseInt(match[1], 10);
              const minutes = parseInt(match[2], 10);
              const ampm = match[4];
              if (ampm) {
                if (ampm.toUpperCase() === "PM" && hours < 12) hours += 12;
                if (ampm.toUpperCase() === "AM" && hours === 12) hours = 0;
              }
              return hours * 3600000 + minutes * 60000;
            }
          } catch (_) {}
        }
        return 0;
      };

      // Group items by employeeId
      const groupedByEmp = {};
      const empOrder = [];
      display.forEach((item) => {
        const empId = item.employeeId?.toString() || "unknown";
        if (!groupedByEmp[empId]) {
          groupedByEmp[empId] = [];
          empOrder.push(empId);
        }
        groupedByEmp[empId].push(item);
      });

      // Sort items within each employee group by timestamp (newest task first)
      empOrder.forEach((empId) => {
        groupedByEmp[empId].sort((a, b) => {
          const tA = getItemTimestamp(a);
          const tB = getItemTimestamp(b);
          if (tA > 0 && tB > 0 && tA !== tB) return tB - tA;
          return a.priority - b.priority;
        });
      });

      const getCategoryRank = (items) => {
        if (!items || !items.length) return 4;
        // Priority order:
        // 1st: leave (rank 1)
        // 2nd: noTask (rank 2)
        // 3rd: notStarted (rank 3)
        // 4th: task started (rank 4)
        if (items.some((it) => it.type === "leave")) return 1;
        if (items.some((it) => it.type === "noTask")) return 2;
        if (items.some((it) => it.type === "notStarted")) return 3;
        return 4;
      };

      // Sort employee groups by:
      // 1st: leave, 2nd: no task available, 3rd: not started, 4th: task started (newest first)
      empOrder.sort((empIdA, empIdB) => {
        const itemsA = groupedByEmp[empIdA];
        const itemsB = groupedByEmp[empIdB];

        const rankA = getCategoryRank(itemsA);
        const rankB = getCategoryRank(itemsB);

        if (rankA !== rankB) {
          return rankA - rankB;
        }

        // For task started (rank 4), sort by newest task timestamp on top
        if (rankA === 4) {
          const timestampsA = itemsA
            .map((it) => getItemTimestamp(it))
            .filter((t) => t > 0);
          const timestampsB = itemsB
            .map((it) => getItemTimestamp(it))
            .filter((t) => t > 0);

          const maxA = timestampsA.length ? Math.max(...timestampsA) : 0;
          const maxB = timestampsB.length ? Math.max(...timestampsB) : 0;

          if (maxA !== maxB) return maxB - maxA;
        }

        return 0;
      });

      // Flatten the sorted groups into final list
      const sortedDisplay = [];
      empOrder.forEach((empId) => {
        sortedDisplay.push(...groupedByEmp[empId]);
      });

      const finalDisplay = sortedDisplay.map((item, idx) => ({
        ...item,
        color: avatarColors[idx % avatarColors.length],
      }));

      setTodaysWorkItems(finalDisplay);
      setLoadingEmployees(false);
      setImageErrors({});
    };
    load();
  }, [
    loading,
    apiBaseUrl,
    unscheduledTask,
    dayTask,
    JSON.stringify(employees),
  ]);

  const formatDate = (s) => {
    if (!s) return "";
    return new Date(s)
      .toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
      .replace(/\//g, "-");
  };

  const formatTime12h = (t) => {
    if (!t) return "";
    try {
      return new Date(`2000-01-01T${t}`).toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      });
    } catch (_) {
      return t;
    }
  };

  const renderTooltipPortal = () => {
    if (!tooltipItem) return null;
    const item = tooltipItem;
    const GAP = 14;
    const tooltipW = 220;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left = mousePos.x + GAP;
    let top = mousePos.y + GAP;
    if (left + tooltipW > vw - 8) left = mousePos.x - tooltipW - GAP;
    if (left < 8) left = 8;
    const estH = 130;
    if (top + estH > vh - 8) top = mousePos.y - estH - GAP;
    if (top < 8) top = 8;
    return createPortal(
      <div
        ref={tooltipRef}
        style={{
          position: "fixed",
          top,
          left,
          backgroundColor: "#0F172A",
          color: "#F1F5F9",
          padding: "0.55vw 0.75vw",
          borderRadius: "0.55vw",
          fontSize: "0.68vw",
          zIndex: 99999,
          boxShadow: "0 0.5vw 1.5vw rgba(15, 23, 42, 0.28)",
          maxWidth: "18vw",
          whiteSpace: "normal",
          wordBreak: "break-word",
          pointerEvents: "none",
          lineHeight: "1.45",
          border: "0.06vw solid rgba(255, 255, 255, 0.08)",
        }}
      >
        {item.projectName && (
          <div className="mb-[0.25vw]">
            <span className="text-slate-400 font-medium">Project: </span>
            <span className="text-white font-semibold">{item.projectName}</span>
          </div>
        )}
        {item.taskName && item.taskName !== "No Task" && (
          <div className="mb-[0.25vw]">
            <span className="text-slate-400 font-medium">Task: </span>
            <span className="text-slate-100">{item.taskName}</span>
          </div>
        )}
        {item.isActivity && item.activityName && (
          <div className="mb-[0.25vw]">
            <span className="text-slate-400 font-medium">Activity: </span>
            <span className="text-slate-100">{item.activityName}</span>
          </div>
        )}
        {(item.startDate || item.endDate || item.startedAt || item.reportedAt) && (
          <div className="mt-[0.35vw] pt-[0.3vw] border-t border-slate-700/80 flex flex-col gap-[0.15vw] text-[0.64vw]">
            {item.startDate && (
              <div>
                <span className="text-slate-400">Start: </span>
                <span className="text-slate-200">
                  {item.startDate}
                  {item.startTime && ` • ${formatTime12h(item.startTime)}`}
                </span>
              </div>
            )}
            {item.endDate && (
              <div>
                <span className="text-slate-400">End: </span>
                <span className="text-slate-200">
                  {item.endDate}
                  {item.endTime && ` • ${formatTime12h(item.endTime)}`}
                </span>
              </div>
            )}
            {item.startedAt && (
              <div>
                <span className="text-slate-400">Started: </span>
                <span className="text-emerald-300 font-medium">
                  {new Date(item.startedAt).toLocaleDateString("en-GB", {
                    timeZone: "Asia/Kolkata",
                  })}
                  {" • "}
                  {new Date(item.startedAt).toLocaleTimeString("en-US", {
                    timeZone: "Asia/Kolkata",
                    hour: "numeric",
                    minute: "2-digit",
                    hour12: true,
                  })}
                </span>
              </div>
            )}
            {item.reportedAt && (
              <div>
                <span className="text-slate-400">Reported: </span>
                <span className="text-sky-300 font-medium">
                  {new Date(item.reportedAt).toLocaleDateString("en-GB", {
                    timeZone: "Asia/Kolkata",
                  })}
                  {" • "}
                  {new Date(item.reportedAt).toLocaleTimeString("en-US", {
                    timeZone: "Asia/Kolkata",
                    hour: "numeric",
                    minute: "2-digit",
                    hour12: true,
                  })}
                </span>
              </div>
            )}
          </div>
        )}
      </div>,
      document.body,
    );
  };

  const renderList = () => {
    if (loading || loadingEmployees)
      return (
        <div className="p-3 space-y-3 animate-pulse">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="flex items-center gap-3 p-2 border-b border-gray-100"
            >
              <div className="w-[2.08vw] h-[2.08vw] bg-gray-200 rounded-full shrink-0" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3 bg-gray-200 rounded w-1/3" />
                <div className="h-2.5 bg-gray-100 rounded w-2/3" />
              </div>
            </div>
          ))}
        </div>
      );
    if (!todaysWorkItems.length)
      return (
        <div
          style={{ padding: "1.04vw", textAlign: "center", color: "#6B7280" }}
        >
          No employees found.
        </div>
      );

    return todaysWorkItems.map((item, idx) => {
      const showAvatar = item.avatar && !imageErrors[item.id];
      const isHov = tooltipItem?.id === item.id;
      const isLeave = item.type === "leave";
      const isNone = item.type === "noTask" || item.type === "notStarted" || isLeave;
      const isLowerOpacity = item.type === "notStarted";
      const isCardHovered = hoveredCardId === item.id;
      const showMarkLeaveBtn = canManageLeave && (item.type === "notStarted" || item.type === "noTask");
      const showRemoveLeaveBtn = canManageLeave && isLeave && item.isDashboardMarked;
      const isBusy = processingLeaveEmpId === item.employeeId;

      return (
        <div
          key={item.id}
          className="task-card-reveal"
          style={{
            display: "flex",
            alignItems: "flex-start",
            padding: "0.83vw",
            borderBottom: "0.05vw solid #E5E7EB",
            gap: "0.625vw",
            position: "relative",
            backgroundColor: isCardHovered ? "#F9FAFB" : isHov ? "#F9FAFB" : "transparent",
            transition: "background-color 0.2s ease",
            opacity: item.type === "noTask" ? 0.6 : 1,
            animationDelay: `${Math.min(idx, 10) * 55}ms`,
          }}
          onMouseEnter={() => {
            setHoveredCardId(item.id);
            if (!isNone) setTooltipItem(item);
          }}
          onMouseMove={(e) => {
            if (!isNone) setMousePos({ x: e.clientX, y: e.clientY });
          }}
          onMouseLeave={() => {
            setHoveredCardId(null);
            setTooltipItem(null);
          }}
        >
          <div
            style={{
              position: "relative",
              width: "2.08vw",
              height: "2.08vw",
              borderRadius: "50%",
              flexShrink: 0,
              overflow: "hidden",
              opacity: isLowerOpacity ? 0.6 : 1,
            }}
            className="bg-blue-500 flex items-center justify-center text-white font-semibold"
          >
            <span style={{ fontSize: "0.73vw" }}>{item.initials}</span>
            {showAvatar && (
              <img
                src={item.avatar}
                alt={item.employeeName}
                decoding="async"
                style={{
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  borderRadius: "50%",
                }}
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
              />
            )}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.42vw",
                marginBottom: "0.21vw",
                flexWrap: "wrap",
              }}
            >
              <span
                style={{
                  fontWeight: "600",
                  color: "#111827",
                  fontSize: "0.78vw",
                }}
              >
                {item.employeeName}
              </span>
              <span
                style={{
                  fontSize: "0.6vw",
                  padding: "0.1vw 0.42vw",
                  borderRadius: "0.21vw",
                  backgroundColor: isLeave
                    ? "#FEF3C7"
                    : item.type === "noTask"
                    ? "#F3F4F6"
                    : item.type === "notStarted"
                    ? "#FEE2E2"
                    : "#E0E7FF",
                  color: isLeave
                    ? "#D97706"
                    : item.type === "noTask"
                    ? "#6B7280"
                    : item.type === "notStarted"
                    ? "#DC2626"
                    : "#4338CA",
                  fontWeight: "500",
                }}
              >
                {getTypeLabel(item.type)}
              </span>

              {/* Action buttons visible on hover for Team Head & Project Head */}
              {isCardHovered && showMarkLeaveBtn && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={(e) => handleMarkAsLeave(item, e)}
                  className="ml-auto text-[0.62vw] px-[0.45vw] py-[0.12vw] rounded font-medium bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-300 transition-all cursor-pointer shadow-xs active:scale-95 disabled:opacity-50"
                  title="Mark this employee on leave for today"
                >
                  {isBusy ? "Saving..." : "Mark as Leave"}
                </button>
              )}

              {isCardHovered && showRemoveLeaveBtn && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={(e) => handleRemoveLeave(item, e)}
                  className="ml-auto text-[0.62vw] px-[0.45vw] py-[0.12vw] rounded font-medium bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 transition-all cursor-pointer shadow-xs active:scale-95 disabled:opacity-50"
                  title="Remove leave for today"
                >
                  {isBusy ? "Removing..." : "Remove Leave"}
                </button>
              )}

              {!isNone && item.reportedAt && (
                <span
                  style={{
                    marginLeft: "auto",
                    fontSize: ".72vw",
                    color: "#0894ecff",
                    backgroundColor: "#e9edf4ff",
                    padding: "0.08vw 0.38vw",
                    borderRadius: "0.21vw",
                    fontWeight: "500",
                    whiteSpace: "nowrap",
                  }}
                >
                  {new Date(item.reportedAt).toLocaleTimeString("en-US", {
                    timeZone: "Asia/Kolkata",
                    hour: "numeric",
                    minute: "2-digit",
                    hour12: true,
                  })}
                </span>
              )}
            </div>
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "0.5vw" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                {!isNone && item.projectName && (
                  <div
                    style={{
                      fontSize: "0.67vw",
                      color: "#6B7280",
                      marginBottom: "0.1vw",
                    }}
                  >
                    <strong>Project: </strong>
                    {item.projectName}
                  </div>
                )}
                {item.isActivity && item.activityName ? (
                  <>
                    <div
                      style={{
                        fontSize: "0.72vw",
                        color: "#374151",
                        marginBottom: "0.1vw",
                      }}
                    >
                      <strong>Task:</strong> {item.taskName}
                    </div>
                    <div
                      style={{
                        fontSize: "0.72vw",
                        color: "#374151",
                        marginBottom: "0.1vw",
                      }}
                    >
                      <strong>Activity:</strong> {item.activityName}
                    </div>
                  </>
                ) : (
                  <div
                    style={{
                      fontSize: "0.72vw",
                      color: isNone ? "#9CA3AF" : "#374151",
                      marginBottom: "0.1vw",
                    }}
                  >
                    {!isNone && <strong>Task: </strong>}
                    {item.taskName}
                  </div>
                )}
              </div>
              {!isNone &&
                (item.type === "dayTask" ||
                  item.type === "activity") &&
                item.hasReport && (
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "flex-end",
                      gap: "0.2vw",
                      flexShrink: 0,
                    }}
                  >
                    {typeof item.percentage === "number" && (
                      <span
                        style={{
                          fontSize: "0.65vw",
                          fontWeight: "600",
                          color: "#374151",
                        }}
                      >
                        {item.percentage}%
                      </span>
                    )}
                    {item.status && (
                      <span
                        style={{
                          fontSize: "0.62vw",
                          fontWeight: "600",
                          padding: "0.08vw 0.38vw",
                          borderRadius: "0.21vw",
                          whiteSpace: "nowrap",
                          backgroundColor:
                            item.status === "Completed"
                              ? "#16a34a"
                              : item.status === "Under Review"
                                ? "#111827"
                                : item.status === "Hold"
                                  ? "#d97706"
                                  : item.status === "Cancelled"
                                    ? "#dc2626"
                                    : "#2563eb",
                          color: "#ffffff",
                        }}
                      >
                        {item.status}
                      </span>
                    )}
                  </div>
                )}
            </div>
          </div>
        </div>
      );
    });
  };

  // Unique departments & employees from deadlineItems for filters
  const deadlineDepartmentOptions = useMemo(() => {
    const set = new Set();
    (deadlineItems || []).forEach((item) => {
      const emp = allEmpMap.get(item.employeeId) || allEmpMap.get(item.employeeId?.toLowerCase?.());
      const dept = item.department || emp?.designation;
      if (dept && dept.trim()) set.add(dept.trim());
    });
    return Array.from(set).sort();
  }, [deadlineItems, allEmpMap]);

  const deadlineEmployeeOptions = useMemo(() => {
    const map = new Map();
    (deadlineItems || []).forEach((item) => {
      const emp = allEmpMap.get(item.employeeId) || allEmpMap.get(item.employeeId?.toLowerCase?.());
      const empName = emp?.employee_name || emp?.employeeName || item.employeeId;
      const dept = (item.department || emp?.designation || "").trim().toLowerCase();

      // If a department is selected, only include employees matching that department
      if (
        deadlineDepartmentFilter !== "all" &&
        dept !== deadlineDepartmentFilter.trim().toLowerCase()
      ) {
        return;
      }

      if (item.employeeId && !map.has(item.employeeId)) {
        map.set(item.employeeId, empName);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [deadlineItems, allEmpMap, deadlineDepartmentFilter]);

  // Filtered deadline items based on search and dropdown filters
  const filteredDeadlines = useMemo(() => {
    let result = deadlineItems;

    // Filter by department
    if (deadlineDepartmentFilter !== "all") {
      result = result.filter((item) => {
        const emp = allEmpMap.get(item.employeeId) || allEmpMap.get(item.employeeId?.toLowerCase?.());
        const dept = item.department || emp?.designation || "";
        return dept.toLowerCase().trim() === deadlineDepartmentFilter.toLowerCase().trim();
      });
    }

    // Filter by employee
    if (deadlineEmployeeFilter !== "all") {
      result = result.filter((item) => {
        const itemEmpId = (item.employeeId || "").toLowerCase().trim();
        const filterId = deadlineEmployeeFilter.toLowerCase().trim();
        return itemEmpId === filterId;
      });
    }

    // Search filter
    if (deadlineSearch.trim()) {
      const q = deadlineSearch.toLowerCase().trim();
      result = result.filter((item) => {
        const emp = allEmpMap.get(item.employeeId) || allEmpMap.get(item.employeeId?.toLowerCase?.());
        const empName = (emp?.employee_name || emp?.employeeName || item.employeeId || "").toLowerCase();
        const proj = (item.projectName || "").toLowerCase();
        const task = (item.taskName || "").toLowerCase();
        const act = (item.activityName || "").toLowerCase();
        return empName.includes(q) || proj.includes(q) || task.includes(q) || act.includes(q);
      });
    }

    return result;
  }, [
    deadlineItems,
    deadlineDepartmentFilter,
    deadlineEmployeeFilter,
    deadlineSearch,
    allEmpMap,
  ]);

  const renderDeadlineList = () => {
    if (loadingDeadlines) {
      return (
        <div className="p-3 space-y-3 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-3 p-2 border-b border-gray-100">
              <div className="w-[2.08vw] h-[2.08vw] bg-gray-200 rounded-full shrink-0" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3 bg-gray-200 rounded w-1/3" />
                <div className="h-2.5 bg-gray-100 rounded w-2/3" />
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (filteredDeadlines.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
          <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center text-blue-500 mb-2">
            <CalendarIcon className="w-5 h-5" />
          </div>
          <p className="text-[0.8vw] font-medium text-gray-700">No deadline tasks found</p>
          <p className="text-[0.68vw] text-gray-400 mt-0.5">
            {activeTaskTab === "deadlines"
              ? "No tasks or activities due on this date."
              : "No tasks found."}
          </p>
        </div>
      );
    }

    // Group deadline items by Department
    const groupedByDept = new Map();
    filteredDeadlines.forEach((item) => {
      const emp = allEmpMap.get(item.employeeId) || allEmpMap.get(item.employeeId?.toLowerCase?.());
      const deptName = (item.department || emp?.designation || "Other").trim() || "Other";
      if (!groupedByDept.has(deptName)) {
        groupedByDept.set(deptName, []);
      }
      groupedByDept.get(deptName).push(item);
    });

    const deptKeys = Array.from(groupedByDept.keys()).sort((a, b) => {
      if (a === "Other") return 1;
      if (b === "Other") return -1;
      return a.localeCompare(b);
    });

    return deptKeys.map((deptName) => {
      const itemsInDept = groupedByDept.get(deptName) || [];
      const isCollapsed = userAuthInfo.isHead && !!collapsedDepts[deptName];

      return (
        <div key={deptName} className="border-b border-gray-100 last:border-b-0">
          {/* Department Header */}
          <div
            onClick={() => {
              if (userAuthInfo.isHead) {
                setCollapsedDepts((prev) => ({
                  ...prev,
                  [deptName]: !prev[deptName],
                }));
              }
            }}
            className={`sticky top-0 z-10 bg-gray-50/95 backdrop-blur-xs px-[0.83vw] py-[0.35vw] border-b border-gray-100 flex items-center justify-between select-none ${
              userAuthInfo.isHead ? "cursor-pointer hover:bg-gray-100/90 transition-colors" : ""
            }`}
            title={userAuthInfo.isHead ? (isCollapsed ? "Click to expand" : "Click to minimize") : undefined}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              {userAuthInfo.isHead && (
                <ChevronDownIcon
                  className={`w-3.5 h-3.5 text-gray-500 transition-transform duration-200 shrink-0 ${
                    isCollapsed ? "-rotate-90" : "rotate-0"
                  }`}
                />
              )}
              <span className="text-[0.68vw] font-medium text-gray-700 tracking-wide truncate">
                {deptName}
              </span>
            </div>
            <span className="text-[0.58vw] text-gray-700 bg-gray-200/80 px-1.5 py-0.2 rounded-full shrink-0">
              {itemsInDept.length}
            </span>
          </div>

          {/* Department Items (collapsible for Heads) */}
          {!isCollapsed &&
            itemsInDept.map((item, index) => {
            const emp = allEmpMap.get(item.employeeId) || allEmpMap.get(item.employeeId?.toLowerCase?.());
            const empName = emp?.employee_name || emp?.employeeName || item.employeeId;
            const avatarUrl = resolveAvatarUrl(emp?.profile_url || emp?.profile);
            const initials = getInitials(empName);

            // Dynamic task status calculation (aligned with AdminReportsTable & EmplyeeReportsTable)
            const taskProgress = item.percentage ?? 0;
            let displayStatus = item.status || "In Progress";

            if (["Hold", "Cancelled"].includes(displayStatus)) {
              // Keep manual status
            } else if (taskProgress >= 100) {
              if (displayStatus === "underReview") {
                displayStatus = "Under Review";
              } else {
                let isDelayed = false;
                if (item.endDate && item.latestReportDate) {
                  try {
                    const [endH, endM] = (item.endTime || "18:30").split(":").map(Number);
                    const endDt = new Date(item.endDate);
                    endDt.setHours(endH, endM, 0, 0);
                    if (new Date(item.latestReportDate) > endDt) {
                      isDelayed = true;
                    }
                  } catch {
                    // fallback
                  }
                }
                displayStatus = isDelayed ? "Delayed" : "Completed";
              }
            } else {
              try {
                const now = new Date();
                const currentIST = new Date(
                  now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" })
                );
                const [endH, endM] = (item.endTime || "18:30").split(":").map(Number);
                const endDt = new Date(item.endDate);
                endDt.setHours(endH, endM, 0, 0);

                if (endDt < currentIST && taskProgress < 100) {
                  displayStatus = "Overdue";
                } else if (taskProgress > 0) {
                  displayStatus = "In Progress";
                } else {
                  displayStatus = item.status === "In Progress" ? "In Progress" : (item.status || "Not Started");
                }
              } catch {
                displayStatus = item.status || "In Progress";
              }
            }

            const getStatusBadgeClass = (st) => {
              switch (st) {
                case "Completed":
                  return "bg-green-100 text-green-700";
                case "In Progress":
                  return "bg-blue-100 text-blue-700";
                case "Delayed":
                  return "bg-yellow-100 text-yellow-800";
                case "Overdue":
                  return "bg-red-100 text-red-700";
                case "Under Review":
                  return "bg-purple-100 text-purple-700";
                case "Hold":
                  return "bg-orange-100 text-orange-700";
                case "Cancelled":
                  return "bg-rose-100 text-rose-700";
                default:
                  return "bg-gray-100 text-gray-700";
              }
            };

            const handleNavigateToProject = () => {
              if (!item.projectId) return;
              navigate("/projects/projectOverview/overview", {
                state: {
                  projectId: item.projectId,
                  projectName: item.projectName,
                  autoOpenReport: true,
                  autoOpenMode: "view",
                  openTaskId: item.taskId,
                  openActivityId: item.isActivity ? item.activityId : null,
                },
              });
            };

            return (
              <div
                key={item.id || index}
                style={{ animationDelay: `${Math.min(index, 10) * 55}ms` }}
                className="task-card-reveal flex items-start gap-[0.6vw] p-[0.6vw] border-b border-gray-100 last:border-b-0 hover:bg-gray-50/80 transition-colors group"
              >
                {avatarUrl && !imageErrors[`deadline_${item.id}`] ? (
                  <img
                    src={avatarUrl}
                    alt={empName}
                    loading="lazy"
                    onError={() =>
                      setImageErrors((prev) => ({ ...prev, [`deadline_${item.id}`]: true }))
                    }
                    className="w-[2.08vw] h-[2.08vw] rounded-full object-cover shrink-0 mt-0.5 border border-gray-200"
                  />
                ) : (
                  <div
                    className="w-[2.08vw] h-[2.08vw] rounded-full flex items-center justify-center font-semibold text-[0.73vw] shrink-0 mt-0.5 bg-blue-500 text-white"
                  >
                    {initials}
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1 mb-0.5">
                    <span className="font-medium text-[0.76vw] text-gray-800 truncate">
                      {empName}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <span
                        className={`text-[0.6vw] px-1.5 py-0.5 rounded font-normal ${getStatusBadgeClass(displayStatus)}`}
                      >
                        {displayStatus}
                      </span>

                      {/* View Project Reports Button */}
                      <button
                        type="button"
                        onClick={handleNavigateToProject}
                        className="flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[0.6vw] font-normal text-blue-600 hover:bg-blue-50 border border-blue-200 transition-colors cursor-pointer"
                        title="View reports for this task in Project Overview"
                      >
                        <span>View</span>
                        <ChevronDownIcon className="w-[0.55vw] h-[0.55vw] -rotate-90 group-hover:translate-x-0.5 transition-transform" />
                      </button>
                    </div>
                  </div>

                  {item.projectName && (
                    <div
                      className="text-[0.66vw] text-gray-700 truncate mb-0.5 cursor-default"
                      title={`Project: ${item.projectName}`}
                    >
                      <span className="text-gray-700">Project:</span> {item.projectName}
                    </div>
                  )}

                  <div className="flex items-center justify-between text-[0.7vw] text-gray-800 mb-0.5">
                    {item.isActivity ? (
                      <div
                        className="truncate flex-1 min-w-0 cursor-default"
                        title={`Task: ${item.taskName} ↳ Activity: ${item.activityName}`}
                      >
                        <span className="text-gray-700">Task:</span> {item.taskName}
                        <span className="text-blue-600 ml-1.5">
                          ↳ <span className="text-gray-700">Act:</span> {item.activityName}
                        </span>
                      </div>
                    ) : (
                      <div
                        className="truncate flex-1 min-w-0 cursor-default"
                        title={`Task: ${item.taskName}`}
                      >
                        <span className="text-gray-700">Task:</span> {item.taskName}
                      </div>
                    )}
                    {typeof item.percentage === "number" && (
                      <span className="text-[0.66vw] text-gray-700 ml-2 shrink-0">{item.percentage}%</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      );
    });
  };

  return (
    <div
      style={{
        backgroundColor: "white",
        borderRadius: "0.9vw",
        boxShadow: "0 0.05vw 0.16vw rgba(0,0,0,0.1)",
        height: "100%",
        minHeight: "72vh",
        display: "flex",
        flexDirection: "column",
      }}
      className="overflow-hidden"
    >
      {/* Header with Segmented Tabs */}
      <div
        style={{
          padding: "0.5vw 0.7vw",
          borderBottom: "0.05vw solid #E5E7EB",
          backgroundColor: "#ffffff",
        }}
        className="flex flex-col gap-[0.4vw] shrink-0"
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.4vw" }}>
          {/* Segmented Tab Buttons */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.2vw",
              backgroundColor: "#F3F4F6",
              padding: "0.15vw",
              borderRadius: "0.4vw",
              flexShrink: 0,
            }}
          >
            <button
              onClick={() => setActiveTaskTab("dailyPlan")}
              style={{
                padding: "0.2vw 0.5vw",
                fontSize: "0.68vw",
                borderRadius: "0.3vw",
                cursor: "pointer",
                border: "none",
                background: activeTaskTab === "dailyPlan" ? "#ffffff" : "transparent",
                color: activeTaskTab === "dailyPlan" ? "#111827" : "#4B5563",
                boxShadow: activeTaskTab === "dailyPlan" ? "0 0.05vw 0.1vw rgba(0,0,0,0.06)" : "none",
                fontWeight: activeTaskTab === "dailyPlan" ? "600" : "500",
                whiteSpace: "nowrap",
                transition: "all 0.15s ease",
              }}
            >
              Today's Tasks
            </button>
            <button
              onClick={() => setActiveTaskTab("deadlines")}
              style={{
                padding: "0.2vw 0.5vw",
                fontSize: "0.68vw",
                borderRadius: "0.3vw",
                cursor: "pointer",
                border: "none",
                background: activeTaskTab === "deadlines" ? "#ffffff" : "transparent",
                color: activeTaskTab === "deadlines" ? "#111827" : "#4B5563",
                boxShadow: activeTaskTab === "deadlines" ? "0 0.05vw 0.1vw rgba(0,0,0,0.06)" : "none",
                fontWeight: activeTaskTab === "deadlines" ? "600" : "500",
                display: "flex",
                alignItems: "center",
                gap: "0.3vw",
                whiteSpace: "nowrap",
                transition: "all 0.15s ease",
              }}
            >
              <span>Deadlines</span>
              {deadlineItems.length > 0 && (
                <span
                  style={{
                    fontSize: "0.6vw",
                    color: "#DC2626",
                    fontWeight: "600",
                  }}
                >
                  {deadlineItems.length}
                </span>
              )}
            </button>
          </div>

          {/* Date Picker Section on Deadlines tab */}
          {activeTaskTab === "deadlines" && (
            <div style={{ flexShrink: 0 }}>
              <DatePickerInline
                value={new Date(deadlineDate + "T00:00:00")}
                onChange={(d) => setDeadlineDate(toDateString(d))}
              />
            </div>
          )}
        </div>

        {/* Filters & Search for Deadlines */}
        {activeTaskTab === "deadlines" && (
          <div style={{ display: "flex", alignItems: "center", gap: "0.4vw", paddingTop: "0.1vw" }}>
            {/* Quick search input with clear (x) button */}
            <div style={{ position: "relative", flex: 1, minWidth: 0, display: "flex", alignItems: "center" }}>
              <input
                type="text"
                placeholder={userAuthInfo.isHead ? "Search employee, project, task..." : "Search project, task..."}
                value={deadlineSearch}
                onChange={(e) => setDeadlineSearch(e.target.value)}
                style={{
                  width: "100%",
                  fontSize: "0.68vw",
                  border: "0.05vw solid #D1D5DB",
                  borderRadius: "0.3vw",
                  padding: "0.22vw 1.6vw 0.22vw 0.5vw",
                  color: "#374151",
                  backgroundColor: "#ffffff",
                  outline: "none",
                }}
              />
              {deadlineSearch && (
                <button
                  type="button"
                  onClick={() => setDeadlineSearch("")}
                  style={{
                    position: "absolute",
                    right: "0.3vw",
                    padding: "0.1vw",
                    color: "#9CA3AF",
                    background: "none",
                    border: "none",
                    borderRadius: "50%",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                  title="Clear search"
                >
                  <XCloseIcon className="w-[0.7vw] h-[0.7vw]" />
                </button>
              )}
            </div>

            {/* Filter Button & Dropdown (for Heads / Management) */}
            {userAuthInfo.isHead && (
              <div style={{ position: "relative" }} ref={deadlineFilterDropdownRef}>
                <button
                  type="button"
                  onClick={() => setShowDeadlineFilterDropdown((prev) => !prev)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.25vw",
                    fontSize: "0.68vw",
                    padding: "0.22vw 0.6vw",
                    borderRadius: "0.3vw",
                    border: deadlineDepartmentFilter !== "all" || deadlineEmployeeFilter !== "all" ? "0.05vw solid #93C5FD" : "0.05vw solid #D1D5DB",
                    backgroundColor: deadlineDepartmentFilter !== "all" || deadlineEmployeeFilter !== "all" ? "#EFF6FF" : "#ffffff",
                    color: deadlineDepartmentFilter !== "all" || deadlineEmployeeFilter !== "all" ? "#2563EB" : "#374151",
                    fontWeight: deadlineDepartmentFilter !== "all" || deadlineEmployeeFilter !== "all" ? "600" : "500",
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                  }}
                  title="Filter by Department or Employee"
                >
                  <FilterIcon className="w-[0.72vw] h-[0.72vw]" />
                  <span>Filter</span>
                  {(deadlineDepartmentFilter !== "all" || deadlineEmployeeFilter !== "all") && (
                    <span style={{ width: "0.35vw", height: "0.35vw", borderRadius: "50%", backgroundColor: "#2563EB" }} />
                  )}
                </button>

                {/* Filter Popup Dropdown */}
                {showDeadlineFilterDropdown && (
                  <div
                    style={{
                      position: "absolute",
                      right: 0,
                      top: "calc(100% + 0.3vw)",
                      width: "15vw",
                      minWidth: "200px",
                      backgroundColor: "#ffffff",
                      borderRadius: "0.4vw",
                      boxShadow: "0 0.4vw 1vw rgba(0,0,0,0.15)",
                      border: "0.05vw solid #E5E7EB",
                      padding: "0.6vw",
                      zIndex: 50,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        paddingBottom: "0.4vw",
                        marginBottom: "0.4vw",
                        borderBottom: "0.05vw solid #F3F4F6",
                      }}
                    >
                      <span style={{ fontSize: "0.72vw", fontWeight: "600", color: "#1F2937" }}>Filters</span>
                      {(deadlineDepartmentFilter !== "all" || deadlineEmployeeFilter !== "all") && (
                        <button
                          type="button"
                          onClick={() => {
                            setDeadlineDepartmentFilter("all");
                            setDeadlineEmployeeFilter("all");
                          }}
                          style={{
                            fontSize: "0.62vw",
                            color: "#2563EB",
                            background: "none",
                            border: "none",
                            cursor: "pointer",
                            padding: 0,
                          }}
                        >
                          Reset
                        </button>
                      )}
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: "0.4vw" }}>
                      <div>
                        <label style={{ display: "block", fontSize: "0.62vw", fontWeight: "500", color: "#4B5563", marginBottom: "0.2vw" }}>
                          Department
                        </label>
                        <select
                          value={deadlineDepartmentFilter}
                          onChange={(e) => {
                            setDeadlineDepartmentFilter(e.target.value);
                            setDeadlineEmployeeFilter("all");
                          }}
                          style={{
                            width: "100%",
                            fontSize: "0.66vw",
                            border: "0.05vw solid #E5E7EB",
                            borderRadius: "0.25vw",
                            padding: "0.2vw 0.4vw",
                            color: "#374151",
                            backgroundColor: "#F9FAFB",
                            outline: "none",
                            cursor: "pointer",
                          }}
                        >
                          <option value="all">All Departments</option>
                          {deadlineDepartmentOptions.map((dept) => (
                            <option key={dept} value={dept}>
                              {dept}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "0.62vw", fontWeight: "500", color: "#4B5563", marginBottom: "0.2vw" }}>
                          Employee
                        </label>
                        <select
                          value={deadlineEmployeeFilter}
                          onChange={(e) => setDeadlineEmployeeFilter(e.target.value)}
                          style={{
                            width: "100%",
                            fontSize: "0.66vw",
                            border: "0.05vw solid #E5E7EB",
                            borderRadius: "0.25vw",
                            padding: "0.2vw 0.4vw",
                            color: "#374151",
                            backgroundColor: "#F9FAFB",
                            outline: "none",
                            cursor: "pointer",
                          }}
                        >
                          <option value="all">All Employees</option>
                          {deadlineEmployeeOptions.map((emp) => (
                            <option key={emp.id} value={emp.id}>
                              {emp.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* List Container */}
      <style>{`
        @keyframes taskCardReveal {
          from {
            opacity: 0;
            transform: translateX(-16px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }
        .task-card-reveal {
          animation: taskCardReveal 0.45s cubic-bezier(0.22, 1, 0.36, 1) both;
          will-change: transform, opacity;
        }
      `}</style>
      <div
        key={activeTaskTab}
        style={{ borderRadius: "0 0 0.42vw 0.42vw" }}
        className="overflow-y-auto custom-scroll flex-1 min-h-0 bg-white text-gray-700"
      >
        {activeTaskTab === "dailyPlan" ? renderList() : renderDeadlineList()}
      </div>
      {renderTooltipPortal()}
    </div>
  );
};

// ─── CELEBRATIONS CARD ────────────────────────────────────────────────────────
const CelebrationsCard = ({ apiBaseUrl, isExpanded }) => {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [celebrations, setCelebrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [sliding, setSliding] = useState(false);
  const [slideDir, setSlideDir] = useState("left");
  const [imgError, setImgError] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [quoteTooltip, setQuoteTooltip] = useState(null); // { text, x, y }
  const intervalRef = useRef(null);

  const isToday = toDateString(selectedDate) === toDateString(new Date());
  const API_URL1 = import.meta.env.VITE_API_BASE_URL1 || apiBaseUrl;

  useEffect(() => {
    const fetch_ = async () => {
      setLoading(true);
      try {
        const dateStr = toDateString(selectedDate);
        const res = await fetch(
          `${apiBaseUrl}/celebrations/today?date=${dateStr}`,
        );
        const data = await res.json();
        const filtered = (data.status ? data.celebrations : []).filter(
          (c) => c.occasion !== "Announcement",
        );
        setCelebrations(filtered);
        setCurrentIndex(0);
        setImgError(false);

        // Preload all celebration images so they switch instantly without delay
        filtered.forEach((c) => {
          if (c.imageUrl) {
            const raw = c.imageUrl;
            const fullUrl = raw.startsWith("http") || raw.startsWith("data:")
              ? raw
              : raw.startsWith("/api/")
                ? `${(apiBaseUrl || "").replace(/\/api\/?$/, "")}${raw}`
                : `${API_URL1}${raw}`;
            const preloader = new Image();
            preloader.src = fullUrl;
          }
        });
      } catch {
        setCelebrations([]);
      } finally {
        setLoading(false);
      }
    };
    fetch_();
  }, [apiBaseUrl, toDateString(selectedDate)]);

  // Auto-rotate — pauses on hover
  useEffect(() => {
    if (celebrations.length <= 1 || isHovered) return;
    intervalRef.current = setInterval(() => goNext(), 3500);
    return () => clearInterval(intervalRef.current);
  }, [celebrations.length, isHovered]);

  useEffect(() => {
    setImgError(false);
  }, [currentIndex]);

  const triggerSlide = (dir, cb) => {
    setSlideDir(dir);
    setSliding(true);
    setTimeout(() => {
      cb();
      setSliding(false);
    }, 220);
  };
  const goNext = () =>
    triggerSlide("left", () =>
      setCurrentIndex((p) => (p + 1) % celebrations.length),
    );
  const goPrev = () =>
    triggerSlide("right", () =>
      setCurrentIndex(
        (p) => (p - 1 + celebrations.length) % celebrations.length,
      ),
    );

  return (
    <div className="bg-white rounded-xl shadow-sm h-full flex flex-col overflow-hidden">
      <div
        style={{
          padding: "0.65vw 0.85vw",
          borderBottom: "0.05vw solid #E5E7EB",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.4vw" }}>
          <IconifyIcon icon="solar:confetti-bold-duotone" className="w-[1.25vw] h-[1.25vw] text-amber-500" />
          <span
            style={{ fontSize: "0.88vw", fontWeight: "600", color: "#111827" }}
          >
            Celebrations
          </span>
        </div>
        <DatePickerInline
          value={selectedDate}
          onChange={(d) => setSelectedDate(d)}
        />
      </div>

      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflow: "hidden",
          position: "relative",
        }}
      >
        {loading ? (
          <div className="p-4 space-y-3 h-full animate-pulse flex flex-col justify-center">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-gray-200 rounded-full" />
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-gray-200 rounded w-1/2" />
                <div className="h-3 bg-gray-100 rounded w-1/3" />
              </div>
            </div>
            <div className="h-10 bg-gray-100 rounded-lg w-full mt-2" />
          </div>
        ) : celebrations.length === 0 ? (
          <div
            style={{
              height: "100%",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.5vw",
              color: "#9CA3AF",
            }}
          >
            <span style={{ fontSize: "2vw" }}>🎉</span>
            <span style={{ fontSize: "0.82vw", fontWeight: "500" }}>
              No celebrations {isToday ? "today" : "on this date"}
            </span>
          </div>
        ) : (
          <>
            <div
              style={{
                height: "100%",
                padding: "0.7vw",
                transform: sliding
                  ? `translateX(${slideDir === "left" ? "-6%" : "6%"})`
                  : "translateX(0)",
                opacity: sliding ? 0 : 1,
                transition:
                  "transform 0.22s cubic-bezier(0.4,0,0.2,1), opacity 0.22s ease",
              }}
              onMouseEnter={() => setIsHovered(true)}
              onMouseLeave={() => setIsHovered(false)}
            >
              {(() => {
                const item = celebrations[currentIndex];
                const os = getOccasionStyle(item.occasion);
                const rawUrl = item.imageUrl;
                const imgUrl = rawUrl
                  ? rawUrl.startsWith("http") || rawUrl.startsWith("data:")
                    ? rawUrl
                    : rawUrl.startsWith("/api/")
                      ? `${(apiBaseUrl || "").replace(/\/api\/?$/, "")}${rawUrl}`
                      : `${API_URL1}${rawUrl}`
                  : null;
                const showImg = imgUrl && !imgError;
                const isBday = item.occasion === "Birthday";
                const needsTransparentBg = [
                  "Birthday",
                  "Work Anniversary",
                  "Celebration",
                ].includes(item.occasion);
                // then in the div:
                return (
                  <div
                    key={currentIndex}
                    onClick={() => setShowModal(true)}
                    title="Click to view full celebration"
                    style={{
                      height: "100%",
                      borderRadius: "0.7vw",
                      background: needsTransparentBg ? "transparent" : os.bg,
                      border: `0.05vw solid ${os.soft}`,
                      padding: isExpanded ? "1vw" : "0.8vw",
                      display: "flex",
                      flexDirection: showImg ? (isExpanded ? "column" : "row") : "column",
                      alignItems: isExpanded ? "center" : "stretch",
                      gap: isExpanded ? "0.8vw" : "0.7vw",
                      overflow: "hidden",
                      position: "relative",
                      cursor: "pointer",
                      transition: "all 0.2s ease",
                    }}
                  >
                    {isBday && <BirthdayConfetti />}
                    {item.occasion === "Work Anniversary" && (
                      <AnniversaryStars />
                    )}
                    {item.occasion === "Celebration" && <CelebrationBalloons />}

                    {/* Image */}
                    {showImg && (
                      <div
                        className="card-img-pop"
                        style={{
                          width: isExpanded ? "100%" : "40%",
                          height: isExpanded ? "58%" : "100%",
                          borderRadius: "0.6vw",
                          overflow: "hidden",
                          flexShrink: 0,
                          position: "relative",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          zIndex: 1,
                        }}
                      >
                        <img
                          key={imgUrl}
                          src={imgUrl}
                          alt={item.occasion}
                          style={{
                            width: "100%",
                            height: "100%",
                            objectFit: "contain",
                            borderRadius: "0.6vw",
                          }}
                          onError={() => setImgError(true)}
                        />
                      </div>
                    )}
                    {imgUrl && !showImg && (
                      <img
                        src={imgUrl}
                        alt=""
                        style={{ display: "none" }}
                        onError={() => setImgError(true)}
                      />
                    )}

                    {/* Info */}
                    <div
                      className="card-text-reveal"
                      style={{
                        flex: 1,
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                        minWidth: 0,
                        paddingLeft: "0.4vw",
                        position: "relative",
                        zIndex: 1,
                      }}
                    >
                      <div style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
                        <div
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "0.3vw",
                            background: os.soft,
                            border: `0.05vw solid ${os.accent}33`,
                            borderRadius: "2vw",
                            padding: "0.15vw 0.5vw",
                            marginBottom: "0.35vw",
                            alignSelf: "flex-start",
                          }}
                        >
                          <span style={{ fontSize: "0.85vw" }}>{os.icon}</span>
                          <span
                            style={{
                              fontSize: "0.72vw",
                              fontWeight: "700",
                              color: os.accent,
                              letterSpacing: "0.02em",
                            }}
                          >
                            {os.label}
                          </span>
                        </div>
                        {item.quote && (
                          <p
                            onMouseEnter={(e) => {
                              const rect = e.currentTarget.getBoundingClientRect();
                              setQuoteTooltip({
                                text: item.quote,
                                x: Math.min(rect.left, window.innerWidth - 380),
                                y: rect.bottom + 8,
                              });
                            }}
                            onMouseMove={(e) => {
                              setQuoteTooltip((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      x: Math.min(e.clientX + 10, window.innerWidth - 380),
                                      y: e.clientY + 14,
                                    }
                                  : null,
                              );
                            }}
                            onMouseLeave={() => setQuoteTooltip(null)}
                            style={{
                              fontSize: "0.82vw",
                              color: "#374151",
                              lineHeight: "1.45",
                              fontStyle: "italic",
                              paddingLeft: "0.6vw",
                              display: "-webkit-box",
                              WebkitLineClamp: showImg ? 8 : 10,
                              WebkitBoxOrient: "vertical",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              margin: 0,
                              flex: 1,
                            }}
                          >
                            {item.quote}
                          </p>
                        )}
                      </div>
                      {celebrations.length > 1 && (
                        <div
                          style={{
                            display: "flex",
                            gap: "0.25vw",
                            marginTop: "0.4vw",
                          }}
                        >
                          {celebrations.map((_, i) => (
                            <div
                              key={i}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (i !== currentIndex) {
                                  triggerSlide(
                                    i > currentIndex ? "left" : "right",
                                    () => setCurrentIndex(i),
                                  );
                                }
                              }}
                              style={{
                                cursor: "pointer",
                                width: i === currentIndex ? "1vw" : "0.35vw",
                                height: "0.35vw",
                                borderRadius: "0.2vw",
                                backgroundColor:
                                  i === currentIndex ? os.accent : "#D1D5DB",
                                transition: "all 0.25s ease",
                              }}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>

            {celebrations.length > 1 && (
              <>
                <button
                  onClick={goPrev}
                  style={{
                    position: "absolute",
                    left: "0.5vw",
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "rgba(255,255,255,0.92)",
                    border: "0.05vw solid #E5E7EB",
                    borderRadius: "50%",
                    width: "1.5vw",
                    height: "1.5vw",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: "0 1px 6px rgba(0,0,0,0.12)",
                    zIndex: 10,
                  }}
                >
                  <ChevronLeftIcon className="w-[0.75vw] h-[0.75vw] text-gray-600" />
                </button>
                <button
                  onClick={goNext}
                  style={{
                    position: "absolute",
                    right: "0.5vw",
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "rgba(255,255,255,0.92)",
                    border: "0.05vw solid #E5E7EB",
                    borderRadius: "50%",
                    width: "1.5vw",
                    height: "1.5vw",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: "0 1px 6px rgba(0,0,0,0.12)",
                    zIndex: 10,
                  }}
                >
                  <ChevronRightIcon className="w-[0.75vw] h-[0.75vw] text-gray-600" />
                </button>
              </>
            )}
          </>
        )}
      </div>

      {/* Full Celebration Popup Modal */}
      {showModal && celebrations[currentIndex] && (
        <div
          onClick={() => setShowModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs modal-backdrop-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl shadow-2xl overflow-hidden max-w-2xl w-full flex flex-col md:flex-row relative modal-pop-in"
            style={{ maxHeight: "85vh" }}
          >
            {/* Close Button */}
            <button
              onClick={() => setShowModal(false)}
              className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-white/80 hover:bg-white text-gray-600 hover:text-gray-900 flex items-center justify-center shadow-md transition-all cursor-pointer"
              title="Close"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            {/* Modal Image */}
            {celebrations[currentIndex].imageUrl && !imgError && (
              <div className="md:w-1/2 bg-gray-50 flex items-center justify-center overflow-hidden p-2">
                <img
                  src={
                    celebrations[currentIndex].imageUrl.startsWith("http") || celebrations[currentIndex].imageUrl.startsWith("data:")
                      ? celebrations[currentIndex].imageUrl
                      : celebrations[currentIndex].imageUrl.startsWith("/api/")
                        ? `${(apiBaseUrl || "").replace(/\/api\/?$/, "")}${celebrations[currentIndex].imageUrl}`
                        : `${API_URL1}${celebrations[currentIndex].imageUrl}`
                  }
                  alt={celebrations[currentIndex].occasion}
                  className="w-full h-auto max-h-[70vh] object-contain rounded-xl shadow-sm"
                />
              </div>
            )}

            {/* Modal Text Details */}
            <div className={`p-6 flex flex-col justify-between overflow-y-auto ${celebrations[currentIndex].imageUrl && !imgError ? "md:w-1/2" : "w-full"}`}>
              <div>
                {/* Badge */}
                {(() => {
                  const modalOs = getOccasionStyle(celebrations[currentIndex].occasion);
                  return (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider mb-4"
                      style={{
                        backgroundColor: modalOs.soft || "#EEF2FF",
                        color: modalOs.accent || "#4F46E5",
                      }}
                    >
                      <span>{modalOs.icon || "🎉"}</span>
                      <span>{modalOs.label || celebrations[currentIndex].occasion}</span>
                    </div>
                  );
                })()}

                {/* Name / Title if available */}
                {celebrations[currentIndex].employee_name && (
                  <h3 className="text-xl font-bold text-gray-800 mb-2">
                    {celebrations[currentIndex].employee_name}
                  </h3>
                )}

                {/* Full Unclipped Message */}
                {celebrations[currentIndex].quote && (
                  <blockquote className="text-gray-700 text-sm md:text-base leading-relaxed italic border-l-4 border-indigo-300 pl-4 my-2">
                    "{celebrations[currentIndex].quote}"
                  </blockquote>
                )}
              </div>

              {/* Bottom bar inside modal */}
              <div className="mt-6 pt-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                <span>{selectedDate ? new Date(selectedDate).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : ""}</span>
                <button
                  onClick={() => setShowModal(false)}
                  className="px-4 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium transition cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating Custom Tooltip for Quote */}
      {quoteTooltip &&
        createPortal(
          <div
            style={{
              position: "fixed",
              left: `${quoteTooltip.x}px`,
              bottom: `${Math.max(12, window.innerHeight - quoteTooltip.y + 12)}px`,
              backgroundColor: "rgba(255, 255, 255, 0.96)",
              color: "#1F2937",
              padding: "0.7vw 0.9vw",
              borderRadius: "0.75vw",
              fontSize: "0.76vw",
              lineHeight: "1.55",
              zIndex: 999999,
              boxShadow:
                "0 0.8vw 2vw -0.3vw rgba(15, 23, 42, 0.18), 0 0.3vw 0.8vw -0.2vw rgba(15, 23, 42, 0.08)",
              maxWidth: "22vw",
              wordBreak: "break-word",
              pointerEvents: "none",
              border: "0.06vw solid rgba(226, 232, 240, 0.9)",
              backdropFilter: "blur(8px)",
            }}
          >
            <div className="flex items-center gap-[0.4vw] mb-[0.4vw] text-[0.72vw] font-semibold text-amber-600">
              <IconifyIcon
                icon="solar:confetti-bold-duotone"
                className="w-[1vw] h-[1vw] text-amber-500 shrink-0"
              />
              <span>Celebration Message</span>
            </div>
            <p className="m-0 text-gray-700 font-normal">{quoteTooltip.text}</p>
            <div className="flex items-center gap-[0.3vw] text-[0.62vw] text-gray-400 mt-[0.5vw] pt-[0.4vw] border-t border-gray-100">
              <IconifyIcon
                icon="solar:cursor-linear"
                className="w-[0.8vw] h-[0.8vw] text-gray-400 shrink-0"
              />
              <span>Click card to view in full popup</span>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};

// ─── ANNOUNCEMENTS CARD ───────────────────────────────────────────────────────
const AnnouncementCard = ({ apiBaseUrl }) => {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [sliding, setSliding] = useState(false);
  const [slideDir, setSlideDir] = useState("left");
  const [imgErrors, setImgErrors] = useState({});
  const [isHovered, setIsHovered] = useState(false);
  const intervalRef = useRef(null);

  const isToday = toDateString(selectedDate) === toDateString(new Date());
  const API_URL1 = import.meta.env.VITE_API_BASE_URL1 || apiBaseUrl;

  useEffect(() => {
    const fetch_ = async () => {
      setLoading(true);
      try {
        const dateStr = toDateString(selectedDate);
        const res = await fetch(
          `${apiBaseUrl}/celebrations/announcements?date=${dateStr}`,
        );
        const data = await res.json();
        const list = data.status ? data.announcements : [];
        setAnnouncements(list);
        setCurrentIndex(0);
        setImgErrors({});

        // Preload announcement images
        list.forEach((item) => {
          if (item.imageUrl) {
            const raw = item.imageUrl;
            const fullUrl = raw.startsWith("http")
              ? raw
              : `${API_URL1}${raw}`;
            const preloader = new Image();
            preloader.src = fullUrl;
          }
        });
      } catch {
        setAnnouncements([]);
      } finally {
        setLoading(false);
      }
    };
    fetch_();
  }, [apiBaseUrl, toDateString(selectedDate)]);

  // Auto-rotate — pauses on hover
  useEffect(() => {
    if (announcements.length <= 1 || isHovered) return;
    intervalRef.current = setInterval(() => goNext(), 2000);
    return () => clearInterval(intervalRef.current);
  }, [announcements.length, isHovered]);

  const triggerSlide = (dir, cb) => {
    setSlideDir(dir);
    setSliding(true);
    setTimeout(() => {
      cb();
      setSliding(false);
    }, 220);
  };
  const goNext = () =>
    triggerSlide("left", () =>
      setCurrentIndex((p) => (p + 1) % announcements.length),
    );
  const goPrev = () =>
    triggerSlide("right", () =>
      setCurrentIndex(
        (p) => (p - 1 + announcements.length) % announcements.length,
      ),
    );

  return (
    <div className="bg-white rounded-xl shadow-sm h-full flex flex-col overflow-hidden">
      <div
        style={{
          padding: "0.65vw 0.85vw",
          borderBottom: "0.05vw solid #E5E7EB",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.4vw" }}>
          <IconifyIcon icon="flat-color-icons:advertising" className="w-[1.2vw] h-[1.2vw] text-blue-600 -rotate-12" />
          <span
            style={{ fontSize: "0.88vw", fontWeight: "600", color: "#1D4ED8" }}
          >
            Announcements
          </span>
        </div>
        <DatePickerInline
          value={selectedDate}
          onChange={(d) => setSelectedDate(d)}
        />
      </div>

      <div
        style={{
          flex: 1,
          minHeight: 0,
          position: "relative",
          overflow: "hidden",
        }}
      >
        {loading ? (
          <div className="p-4 space-y-3 h-full animate-pulse flex flex-col justify-center">
            <div className="h-4 bg-gray-200 rounded w-3/4" />
            <div className="h-3 bg-gray-100 rounded w-1/2" />
            <div className="h-12 bg-gray-100 rounded-lg w-full mt-1" />
          </div>
        ) : announcements.length === 0 ? (
          <div
            style={{
              height: "100%",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.5vw",
              color: "#9CA3AF",
            }}
          >
            <IconifyIcon icon="flat-color-icons:advertising" className="w-[2vw] h-[2vw] text-blue-500 -rotate-12" />
            <span style={{ fontSize: "0.82vw", fontWeight: "500" }}>
              No announcements {isToday ? "today" : "on this date"}
            </span>
          </div>
        ) : (
          <div
            style={{
              height: "100%",
              transform: sliding
                ? `translateX(${slideDir === "left" ? "-6%" : "6%"})`
                : "translateX(0)",
              opacity: sliding ? 0 : 1,
              transition:
                "transform 0.22s cubic-bezier(0.4,0,0.2,1), opacity 0.22s ease",
              display: "flex",
              flexDirection: "column",
            }}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
          >
            <div
              className="custom-scroll"
              style={{
                flex: 1,
                minHeight: 0,
                overflowY: "auto",
                padding: "0.7vw",
              }}
            >
              <AnnouncementItem
                key={currentIndex}
                item={announcements[currentIndex]}
                apiUrl1={API_URL1}
                imgError={!!imgErrors[currentIndex]}
                onImgError={() =>
                  setImgErrors((p) => ({ ...p, [currentIndex]: true }))
                }
              />
            </div>
            {announcements.length > 1 && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "0.35vw",
                  padding: "0.4vw 0.7vw",
                  borderTop: "0.05vw solid #F3F4F6",
                  flexShrink: 0,
                }}
              >
                <button
                  onClick={goPrev}
                  style={{
                    background: "#F3F4F6",
                    border: "none",
                    borderRadius: "50%",
                    width: "1.35vw",
                    height: "1.35vw",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <ChevronLeftIcon className="w-[0.7vw] h-[0.7vw] text-gray-500" />
                </button>
                {announcements.map((_, i) => (
                  <div
                    key={i}
                    onClick={() => setCurrentIndex(i)}
                    style={{
                      cursor: "pointer",
                      width: i === currentIndex ? "1vw" : "0.35vw",
                      height: "0.35vw",
                      borderRadius: "0.2vw",
                      backgroundColor:
                        i === currentIndex ? "#3B82F6" : "#D1D5DB",
                      transition: "all 0.25s ease",
                    }}
                  />
                ))}
                <button
                  onClick={goNext}
                  style={{
                    background: "#F3F4F6",
                    border: "none",
                    borderRadius: "50%",
                    width: "1.35vw",
                    height: "1.35vw",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <ChevronRightIcon className="w-[0.7vw] h-[0.7vw] text-gray-500" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const AnnouncementItem = ({ item, apiUrl1, imgError, onImgError }) => {
  const [showImgModal, setShowImgModal] = useState(false);
  const rawUrl = item.imageUrl;
  const imgUrl = rawUrl
    ? rawUrl.startsWith("http")
      ? rawUrl
      : `${apiUrl1}${rawUrl}`
    : null;
  const showImg = imgUrl && !imgError;
  return (
    <div
      style={{
        background: "linear-gradient(135deg,#EFF6FF,#E0EFFE)",
        borderRadius: "0.65vw",
        padding: "0.85vw",
        border: "0.05vw solid #BFDBFE",
        display: "flex",
        flexDirection: "column",
        gap: "0.5vw",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          display: "flex",
          gap: "0.6vw",
          alignItems: "flex-start",
          paddingLeft: "0.4vw",
        }}
      >
        <div
          className="card-img-pop"
          style={{
            flexShrink: 0,
            width: "1.8vw",
            height: "1.8vw",
            borderRadius: "50%",
            background: "#DBEAFE",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <IconifyIcon icon="flat-color-icons:advertising" className="w-[1.05vw] h-[1.05vw] text-blue-600 -rotate-12" />
        </div>
        <div className="card-text-reveal-first" style={{ flex: 1, minWidth: 0 }}>
          {item.title && item.title !== item.quote && (
            <h4
              style={{
                fontSize: "0.92vw",
                fontWeight: "700",
                color: "#1E3A8A",
                margin: "0 0 0.25vw 0",
                wordBreak: "break-word",
              }}
            >
              {item.title}
            </h4>
          )}
          <p
            style={{
              fontSize: "0.85vw",
              color: "#374151",
              lineHeight: "1.55",
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
              margin: 0,
            }}
          >
            {item.quote}
          </p>
        </div>
      </div>
      {showImg && (
        <div
          className="card-img-pop-delayed"
          onClick={() => setShowImgModal(true)}
          title="Click to view full image"
          style={{
            borderRadius: "0.45vw",
            overflow: "hidden",
            cursor: "pointer",
          }}
        >
          <img
            key={imgUrl}
            src={imgUrl}
            alt="announcement"
            style={{ width: "100%", objectFit: "cover", display: "block" }}
            onError={onImgError}
          />
        </div>
      )}
      {imgUrl && !showImg && (
        <img
          src={imgUrl}
          alt=""
          style={{ display: "none" }}
          onError={onImgError}
        />
      )}
      {showImgModal &&
        showImg &&
        createPortal(
          <div
            onClick={() => setShowImgModal(false)}
            className="modal-backdrop-in"
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 9999,
              background: "rgba(0,0,0,0.65)",
              backdropFilter: "blur(4px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "2vw",
            }}
          >
            <button
              type="button"
              onClick={() => setShowImgModal(false)}
              aria-label="Close"
              style={{
                position: "fixed",
                top: "1.5vw",
                right: "1.5vw",
                width: "2.2vw",
                height: "2.2vw",
                borderRadius: "50%",
                background: "#ffffff",
                color: "#111827",
                border: "none",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 0.3vw 1vw rgba(0,0,0,0.3)",
                zIndex: 10000,
              }}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ width: "1.1vw", height: "1.1vw" }}
              >
                <path d="M18 6L6 18" />
                <path d="M6 6l12 12" />
              </svg>
            </button>
            <div
              onClick={(e) => e.stopPropagation()}
              className="modal-pop-in"
              style={{
                position: "relative",
                maxWidth: "70vw",
                maxHeight: "85vh",
              }}
            >
              <div
                style={{
                  background: "#fff",
                  borderRadius: "0.8vw",
                  overflow: "hidden",
                  boxShadow: "0 1vw 3vw rgba(0,0,0,0.35)",
                }}
              >
                <img
                  src={imgUrl}
                  alt="announcement"
                  style={{
                    display: "block",
                    maxWidth: "70vw",
                    maxHeight: "85vh",
                    objectFit: "contain",
                  }}
                />
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

// ─── MEETINGS CARD ────────────────────────────────────────────────────────────
// ─── MINI CALENDAR — defined OUTSIDE MeetingsCard ────────────────────────────
const MiniCalendar = ({
  selectedDate,
  onSelectDate,
  onClose,
  datePickerRef,
  isSameDay,
}) => {
  const [calMonth, setCalMonth] = useState(
    new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1),
  );
  const year = calMonth.getFullYear();
  const month = calMonth.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  return (
    <div
      ref={datePickerRef}
      style={{
        position: "absolute",
        top: "calc(100% + 0.4vw)",
        right: 0,
        backgroundColor: "white",
        border: "0.05vw solid #E5E7EB",
        borderRadius: "0.6vw",
        boxShadow: "0 0.4vw 1.2vw rgba(0,0,0,0.12)",
        padding: "0.8vw",
        zIndex: 200,
        width: "15vw",
      }}
    >
      {/* Month nav */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: "0.6vw",
        }}
      >
        <button
          onClick={() => setCalMonth(new Date(year, month - 1, 1))}
          style={{
            border: "none",
            background: "#F3F4F6",
            borderRadius: "50%",
            width: "1.4vw",
            height: "1.4vw",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <ChevronLeftIcon className="w-[0.7vw] h-[0.7vw] text-gray-600" />
        </button>
        <span
          style={{ fontSize: "0.72vw", fontWeight: "600", color: "#111827" }}
        >
          {calMonth.toLocaleString("default", {
            month: "long",
            year: "numeric",
          })}
        </span>
        <button
          onClick={() => setCalMonth(new Date(year, month + 1, 1))}
          style={{
            border: "none",
            background: "#F3F4F6",
            borderRadius: "50%",
            width: "1.4vw",
            height: "1.4vw",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <ChevronRightIcon className="w-[0.7vw] h-[0.7vw] text-gray-600" />
        </button>
      </div>

      {/* Day headers */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(7,1fr)",
          marginBottom: "0.3vw",
        }}
      >
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <div
            key={i}
            style={{
              textAlign: "center",
              fontSize: "0.58vw",
              fontWeight: "600",
              color: "#9CA3AF",
              padding: "0.1vw 0",
            }}
          >
            {d}
          </div>
        ))}
      </div>

      {/* Date cells */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(7,1fr)",
          gap: "0.1vw",
        }}
      >
        {cells.map((d, i) => {
          if (!d) return <div key={i} />;
          // ✅ Use noon to avoid timezone shifts
          const thisDate = new Date(year, month, d, 12, 0, 0);
          const isSel = isSameDay(thisDate, selectedDate);
          const isToday_ = isSameDay(thisDate, new Date());
          return (
            <div
              key={i}
              onClick={() => {
                onSelectDate(thisDate);
                onClose();
              }}
              style={{
                textAlign: "center",
                fontSize: "0.62vw",
                padding: "0.22vw 0",
                borderRadius: "50%",
                cursor: "pointer",
                backgroundColor: isSel
                  ? "#3B82F6"
                  : isToday_
                    ? "#EFF6FF"
                    : "transparent",
                color: isSel ? "white" : isToday_ ? "#2563EB" : "#374151",
                fontWeight: isSel || isToday_ ? "600" : "400",
              }}
              onMouseEnter={(e) => {
                if (!isSel) e.currentTarget.style.backgroundColor = "#F3F4F6";
              }}
              onMouseLeave={(e) => {
                if (!isSel)
                  e.currentTarget.style.backgroundColor = isToday_
                    ? "#EFF6FF"
                    : "transparent";
              }}
            >
              {d}
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div
        style={{
          borderTop: "0.05vw solid #E5E7EB",
          marginTop: "0.5vw",
          paddingTop: "0.4vw",
          display: "flex",
          justifyContent: "center",
        }}
      >
        <button
          onClick={() => {
            onSelectDate(new Date());
            onClose();
          }}
          style={{
            fontSize: "0.62vw",
            fontWeight: "600",
            color: "#3B82F6",
            border: "none",
            background: "none",
            cursor: "pointer",
          }}
        >
          Go to Today
        </button>
      </div>
    </div>
  );
};

// ─── MEETINGS CARD ────────────────────────────────────────────────────────────
const MeetingsCard = ({ apiBaseUrl, isMinimized, onToggleMinimize }) => {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [weekViewDates, setWeekViewDates] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hoveredMeeting, setHoveredMeeting] = useState(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const cardRefs = useRef({});
  const containerRef = useRef(null);
  const datePickerRef = useRef(null);

  const dateStr = useMemo(() => toDateString(selectedDate), [selectedDate]);

  const monthYearString = selectedDate
    .toLocaleString("default", { month: "long", year: "numeric" })
    .toUpperCase();

  const isSameDay = (d1, d2) =>
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate();

  useEffect(() => {
    const handler = (e) => {
      if (datePickerRef.current && !datePickerRef.current.contains(e.target)) {
        setShowDatePicker(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const dates = [];
    for (let i = -3; i <= 3; i++) {
      const d = new Date(selectedDate);
      d.setDate(d.getDate() + i);
      dates.push({
        fullDate: d,
        num: String(d.getDate()).padStart(2, "0"),
        name: dayNames[d.getDay()],
      });
    }
    setWeekViewDates(dates);
  }, [dateStr]);

  useEffect(() => {
    const fetchMeetings = async () => {
      setLoading(true);
      setMeetings([]);
      try {
        const res = await fetch(`${apiBaseUrl}/calendar/date/${dateStr}`);
        const data = await res.json();
        const onlyMeetings = Array.isArray(data)
          ? data.filter((e) => {
              const type = (e.event_type || e.eventtype || e.eventType || "").toLowerCase().trim();
              return (
                type.includes("meeting") ||
                type.includes("presentation") ||
                type.includes("discuss")
              );
            })
          : [];
        setMeetings(onlyMeetings);
      } catch {
        setMeetings([]);
      } finally {
        setLoading(false);
      }
    };
    fetchMeetings();
  }, [apiBaseUrl, dateStr]);

  const addMonths = (date, months) => {
    const d = new Date(date);
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + months);
    const maxDays = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, maxDays));
    return d;
  };

  const changeDate = (offset) =>
    setSelectedDate((p) => {
      const d = new Date(p);
      d.setDate(d.getDate() + offset);
      return d;
    });

  const formatTime = (t) => {
    if (!t) return null;
    try {
      const [h, m] = t.split(":");
      const hour = parseInt(h);
      const ampm = hour >= 12 ? "PM" : "AM";
      return `${hour % 12 || 12}:${m} ${ampm}`;
    } catch {
      return t;
    }
  };

  const getTooltipStyle = (meetingId) => {
    const cardEl = cardRefs.current[meetingId];
    const containerEl = containerRef.current;
    if (!cardEl || !containerEl) return {};
    const cardRect = cardEl.getBoundingClientRect();
    const containerRect = containerEl.getBoundingClientRect();
    const relTop = cardRect.top - containerRect.top;
    const tooltipH = 80;
    const placeAbove = relTop > tooltipH;
    return {
      position: "absolute",
      top: placeAbove ? relTop - tooltipH - 4 : relTop + cardRect.height + 4,
      left: 0,
      right: 0,
      zIndex: 1000,
    };
  };

  if (isMinimized) {
    return (
      <div
        className="bg-white rounded-xl shadow-sm flex items-center justify-between border border-gray-100 hover:border-blue-200 transition-all"
        style={{ padding: "0.6vw 1vw" }}
      >
        <div className="flex items-center gap-[0.6vw]">
          <h3
            style={{
              fontSize: "0.9vw",
              fontWeight: "600",
              color: "#111827",
              margin: 0,
            }}
          >
            Meetings
          </h3>
          {meetings.length > 0 ? (
            <span className="bg-blue-100 text-blue-700 font-semibold px-[0.5vw] py-[0.1vw] rounded-full text-[0.68vw]">
              {meetings.length} {meetings.length === 1 ? "Meeting" : "Meetings"}
            </span>
          ) : (
            <span className="text-gray-400 text-[0.7vw]">No meetings</span>
          )}
        </div>
        <button
          onClick={onToggleMinimize}
          className="flex items-center gap-[0.3vw] px-[0.5vw] py-[0.2vw] text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg text-[0.7vw] font-medium transition cursor-pointer border border-gray-200"
          title="Expand Meetings"
        >
          <MaximizeIcon className="w-[0.8vw] h-[0.8vw]" />
          <span>Expand</span>
        </button>
      </div>
    );
  }

  return (
    <div
      className="bg-white rounded-xl shadow-sm flex flex-col overflow-hidden h-full"
      style={{ padding: "1vw 1.2vw" }}
    >
      {/* ── Header ── */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: "0.8vw",
          flexShrink: 0,
        }}
      >
        <div className="flex items-center gap-[0.5vw]">
          <h3
            style={{
              fontSize: "0.95vw",
              fontWeight: "600",
              color: "#111827",
              margin: 0,
            }}
          >
            Meetings
          </h3>
          {meetings.length > 0 && (
            <span className="bg-blue-50 text-blue-600 font-semibold px-[0.4vw] py-[0.08vw] rounded-full text-[0.65vw]">
              {meetings.length}
            </span>
          )}
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.4vw",
            position: "relative",
          }}
        >
          <button
            onClick={() => setSelectedDate(new Date())}
            style={{
              fontSize: "0.65vw",
              fontWeight: "600",
              background: "#F3F4F6",
              color: "#374151",
              border: "none",
              borderRadius: "1vw",
              padding: "0.2vw 0.65vw",
              cursor: "pointer",
            }}
          >
            Today
          </button>
          <button
            onClick={onToggleMinimize}
            className="flex items-center justify-center p-[0.3vw] text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition cursor-pointer"
            title="Minimize Meetings"
          >
            <MinimizeIcon className="w-[0.8vw] h-[0.8vw]" />
          </button>
        </div>
      </div>

      {/* ── Week strip ── */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: "0.8vw",
          flexShrink: 0,
          borderBottom: "0.05vw solid #E5E7EB",
          paddingBottom: "0.6vw",
        }}
      >
        <button
          onClick={() => changeDate(-1)}
          style={{
            border: "none",
            background: "none",
            cursor: "pointer",
            padding: "0.25vw",
            borderRadius: "50%",
            display: "flex",
            alignItems: "center",
          }}
          onMouseEnter={(e) => (e.currentTarget.style.background = "#F3F4F6")}
          onMouseLeave={(e) => (e.currentTarget.style.background = "none")}
        >
          <ChevronLeftIcon className="w-[0.9vw] h-[0.9vw] text-gray-500" />
        </button>
        <div
          style={{ display: "flex", justifyContent: "space-around", flex: 1 }}
        >
          {weekViewDates.map((day, i) => {
            const sel = isSameDay(day.fullDate, selectedDate);
            const isToday_ = isSameDay(day.fullDate, new Date());
            return (
              <div
                key={i}
                onClick={() => setSelectedDate(day.fullDate)}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "0.2vw",
                  cursor: "pointer",
                }}
              >
                <span
                  style={{
                    fontSize: "0.72vw",
                    fontWeight: "500",
                    color: "#9CA3AF",
                  }}
                >
                  {day.name}
                </span>
                <span
                  style={{
                    width: "1.9vw",
                    height: "1.9vw",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: "50%",
                    fontSize: "0.82vw",
                    fontWeight: "700",
                    backgroundColor: sel ? "#3B82F6" : "transparent",
                    color: sel ? "white" : isToday_ ? "#3B82F6" : "#111827",
                    transition: "all 0.15s",
                  }}
                >
                  {day.num}
                </span>
              </div>
            );
          })}
        </div>
        <button
          onClick={() => changeDate(1)}
          style={{
            border: "none",
            background: "none",
            cursor: "pointer",
            padding: "0.25vw",
            borderRadius: "50%",
            display: "flex",
            alignItems: "center",
          }}
          onMouseEnter={(e) => (e.currentTarget.style.background = "#F3F4F6")}
          onMouseLeave={(e) => (e.currentTarget.style.background = "none")}
        >
          <ChevronRightIcon className="w-[0.9vw] h-[0.9vw] text-gray-500" />
        </button>
      </div>

      {/* ── Meeting list ── */}
      <div
        ref={containerRef}
        className="custom-scroll"
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          position: "relative",
        }}
      >
        {loading ? (
          <div className="p-3 space-y-3 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="p-3 bg-gray-50 border border-gray-100 rounded-lg space-y-2"
              >
                <div className="h-3.5 bg-gray-200 rounded w-2/3" />
                <div className="h-2.5 bg-gray-100 rounded w-1/3" />
              </div>
            ))}
          </div>
        ) : meetings.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              color: "#9CA3AF",
              fontSize: "0.78vw",
              paddingTop: "2vw",
            }}
          >
            No meetings scheduled
          </div>
        ) : (
          meetings.map((meeting) => {
            const meetingStyle = (() => {
              const now = new Date();
              const status = meeting.event_status || meeting.eventStatus || meeting.eventstatus;
              const actStart = meeting.actual_start_time || meeting.actualStartTime;
              const actEnd = meeting.actual_end_time || meeting.actualEndTime;

              if (status === "Completed" || actEnd) {
                return {
                  bgColor: "#f0fdf4",
                  borderColor: "#86efac",
                  statusText: "Completed",
                  statusBg: "#dcfce7",
                  statusColor: "#166534"
                };
              }

              if (actStart && !actEnd) {
                return {
                  bgColor: "#eff6ff",
                  borderColor: "#93c5fd",
                  statusText: "In Progress",
                  statusBg: "#dbeafe",
                  statusColor: "#1e40af"
                };
              }

              const isTimeDone = (() => {
                if (!meeting.date) return false;
                try {
                  const dateStr = String(meeting.date).includes("T")
                    ? meeting.date.split("T")[0]
                    : String(meeting.date);
                  const timeStr = meeting.start_time || meeting.startTime || "23:59";
                  const dt = new Date(`${dateStr}T${timeStr}`);
                  if (!isNaN(dt.getTime())) return dt < now;
                  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
                  const evDate = new Date(dateStr);
                  evDate.setHours(0, 0, 0, 0);
                  return evDate < todayStart;
                } catch {
                  return false;
                }
              })();

              if (isTimeDone) {
                return {
                  bgColor: "#fef2f2",
                  borderColor: "#fca5a5",
                  statusText: "Time Done (Not Started)",
                  statusBg: "#fee2e2",
                  statusColor: "#991b1b"
                };
              }

              return {
                bgColor: "#F9FAFB",
                borderColor: "#E5E7EB",
                statusText: null,
                statusBg: null,
                statusColor: null
              };
            })();

            const typeVal = (meeting.event_type || meeting.eventtype || meeting.eventType || "").toLowerCase();
            const isTechPres = typeVal === "technical presentation" || typeVal === "technicalpresentation" || typeVal === "technical_presentation";

            if (isTechPres) {
              const techData = meeting.technical_presentation || meeting.technicalPresentation || {};
              const presenter1 = techData.presenter1 || meeting.presenter1 || { name: meeting.title, topic: meeting.agenda };
              const presenter2 = techData.presenter2 || meeting.presenter2 || null;
              const quote = techData.motivationalQuote || meeting.motivationalQuote || "Learning never exhausts the mind; it empowers the future.";

              // Day name and formatted date
              const dayName = (() => {
                if (!meeting.date) return "";
                try {
                  const d = new Date(meeting.date);
                  if (isNaN(d)) return "";
                  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
                  return days[d.getDay()];
                } catch {
                  return "";
                }
              })();

              const dateFormatted = (() => {
                if (!meeting.date) return "";
                try {
                  const d = new Date(meeting.date);
                  if (isNaN(d)) return meeting.date;
                  const day = String(d.getDate()).padStart(2, "0");
                  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
                  return `${day} ${monthNames[d.getMonth()]} ${d.getFullYear()}`;
                } catch (e) {
                  return meeting.date;
                }
              })();

              const shortDate = (() => {
                if (!meeting.date) return "";
                try {
                  const d = new Date(meeting.date);
                  if (isNaN(d)) return meeting.date;
                  const day = String(d.getDate()).padStart(2, "0");
                  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
                  return `${day} ${monthNames[d.getMonth()]}`;
                } catch (e) {
                  return meeting.date;
                }
              })();

              const timeDisplay = (() => {
                const s = formatTime(meeting.start_time || meeting.startTime);
                const e = formatTime(meeting.end_time || meeting.endTime);
                if (s && e) return `${s} - ${e}`;
                return s || e || "3:30 PM - 4:30 PM";
              })();

              const venueDisplay = meeting.link || "Conference Hall";

              return (
                <div
                  key={meeting.id || meeting._id || Math.random()}
                  style={{
                    backgroundColor: meetingStyle.bgColor,
                    border: `0.05vw solid ${meetingStyle.borderColor}`,
                  }}
                  className="mb-[0.8vw] rounded-xl p-[0.9vw] shadow-xs text-left text-gray-800 flex flex-col gap-[0.5vw]"
                >
                  {/* Card Header */}
                  <div className="flex items-center justify-between pb-[0.4vw] border-b border-gray-200">
                    <div className="flex items-center gap-[0.4vw]">
                      <span className="text-[1vw]">📊</span>
                      <h4 className="text-[0.88vw] font-bold text-gray-900">
                        Technical Presentation
                      </h4>
                    </div>
                    {meetingStyle.statusText && (
                      <span
                        style={{
                          fontSize: "0.65vw",
                          fontWeight: "700",
                          backgroundColor: meetingStyle.statusBg,
                          color: meetingStyle.statusColor,
                          padding: "0.1vw 0.4vw",
                          borderRadius: "0.4vw",
                        }}
                      >
                        {meetingStyle.statusText}
                      </span>
                    )}
                  </div>

                  {/* Presenter 1 */}
                  <div className="flex flex-col gap-[0.1vw]">
                    <div className="text-[0.65vw] font-bold text-gray-500 uppercase tracking-wider">
                      Presenter 1
                    </div>
                    <div className="text-[0.82vw] font-bold text-gray-900">
                      {presenter1?.name || meeting.title || "John David"}
                    </div>
                    {presenter1?.topic && (
                      <div className="text-[0.75vw] text-gray-700 mt-[0.1vw]">
                        <span className="font-medium text-gray-500">Topic: </span>
                        <span>{presenter1.topic}</span>
                      </div>
                    )}
                  </div>

                  {/* Presenter 2 (only if Presenter 2 Name exists) */}
                  {presenter2 && presenter2.name && presenter2.name.trim() !== "" && (
                    <>
                      <hr className="border-gray-200" />
                      <div className="flex flex-col gap-[0.1vw]">
                        <div className="text-[0.65vw] font-bold text-gray-500 uppercase tracking-wider">
                          Presenter 2
                        </div>
                        <div className="text-[0.82vw] font-bold text-gray-900">
                          {presenter2.name}
                        </div>
                        {presenter2?.topic && (
                          <div className="text-[0.75vw] text-gray-700 mt-[0.1vw]">
                            <span className="font-medium text-gray-500">Topic: </span>
                            <span>{presenter2.topic}</span>
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {/* Motivational Quote */}
                  {quote && (
                    <>
                      <hr className="border-gray-200" />
                      <div className="text-[0.75vw] italic text-gray-700 py-[0.1vw]">
                        💡 "{quote}"
                      </div>
                    </>
                  )}

                  {/* Actual Meeting Duration / Status */}
                  {(meeting.actual_duration || meeting.actualDuration || meeting.actual_start_time || meeting.actualStartTime) && (
                    <>
                      <hr className="border-gray-200" />
                      <div className="flex items-center justify-between text-[0.72vw] bg-blue-50 border border-blue-100 rounded-lg p-[0.3vw] px-[0.5vw] text-blue-900">
                        {meeting.actual_duration || meeting.actualDuration ? (
                          <span className="font-semibold">
                            ⏱️ Actual Duration: {meeting.actual_duration || meeting.actualDuration}
                          </span>
                        ) : (
                          <span className="font-semibold text-[#1e40af] animate-pulse flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-blue-500"></span> In Progress
                          </span>
                        )}
                      </div>
                    </>
                  )}

                  {/* Event Information (Date, Time, Venue) */}
                  <hr className="border-gray-200" />
                  <div className="flex items-center justify-between text-[0.72vw] text-gray-600 pt-[0.1vw]">
                    <div className="flex items-center gap-[0.2vw]">
                      <span>📅</span>
                      <span className="font-medium">{dateFormatted || shortDate}</span>
                    </div>
                    <div className="flex items-center gap-[0.2vw]">
                      <span>🕒</span>
                      <span className="font-medium">{timeDisplay}</span>
                    </div>
                    <div className="flex items-center gap-[0.2vw]">
                      <span>📍</span>
                      <span className="font-medium truncate max-w-[10vw]" title={venueDisplay}>{venueDisplay}</span>
                    </div>
                  </div>
                </div>
              );
            }

            const isHov = hoveredMeeting === meeting.id;
            const startFmt = formatTime(meeting.start_time);
            const endFmt = formatTime(meeting.end_time);
            const attendeeNames = Array.isArray(meeting.attendees)
              ? meeting.attendees.map((a) => a.employee_name).filter(Boolean)
              : [];
            const hasLink = !!meeting.link;
            const hasAttendees = attendeeNames.length > 0;
            const showTooltip = isHov && (hasLink || hasAttendees);
            const tooltipStyle = showTooltip ? getTooltipStyle(meeting.id) : {};

            return (
              <div
                key={meeting.id}
                style={{ position: "relative", marginBottom: "0.5vw" }}
                ref={(el) => (cardRefs.current[meeting.id] = el)}
                onMouseEnter={() => setHoveredMeeting(meeting.id)}
                onMouseLeave={() => setHoveredMeeting(null)}
              >
                {/* ── Card ── */}
                <div
                  style={{
                    backgroundColor: meetingStyle.bgColor,
                    border: isHov
                      ? `0.05vw solid ${meetingStyle.borderColor}`
                      : `0.05vw solid ${meetingStyle.borderColor}`,
                    borderRadius: "0.6vw",
                    padding: "0.7vw 0.9vw",
                    transition: "border-color 0.15s, background-color 0.15s",
                  }}
                >
                  <div className="flex items-center justify-between">
                    {(startFmt || endFmt) && (
                      <p
                        style={{
                          fontSize: "0.75vw",
                          color: "#6B7280",
                          margin: "0 0 0.2vw 0",
                          fontWeight: "400",
                        }}
                      >
                        {startFmt}
                        {endFmt ? ` - ${endFmt}` : ""}
                      </p>
                    )}
                    {meetingStyle.statusText && (
                      <span
                        style={{
                          fontSize: "0.65vw",
                          fontWeight: "700",
                          backgroundColor: meetingStyle.statusBg,
                          color: meetingStyle.statusColor,
                          padding: "0.1vw 0.4vw",
                          borderRadius: "0.4vw",
                        }}
                      >
                        {meetingStyle.statusText}
                      </span>
                    )}
                  </div>
                  <p
                    style={{
                      fontSize: "0.85vw",
                      fontWeight: "700",
                      color: "#111827",
                      margin: "0 0 0.15vw 0",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                    title={meeting.title}
                  >
                    {meeting.title}
                  </p>
                  {(meeting.event_type || meeting.eventtype || meeting.eventType || meeting.subtype) && (
                    <p
                      style={{
                        fontSize: "0.8vw",
                        color: "#6B7280",
                        margin: "0 0 0.1vw 0",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {[
                        meeting.event_type || meeting.eventtype || meeting.eventType,
                        meeting.subtype,
                      ]
                        .filter(Boolean)
                        .filter((v, i, a) => a.indexOf(v) === i)
                        .join(" • ")}
                    </p>
                  )}
                  {meeting.agenda && (
                    <p
                      style={{
                        fontSize: "0.75vw",
                        color: "#9CA3AF",
                        margin: 0,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                      title={meeting.agenda}
                    >
                      {meeting.agenda}
                    </p>
                  )}
                </div>

                {/* ── Tooltip ── */}
                {showTooltip && (
                  <div
                    style={{
                      ...tooltipStyle,
                      backgroundColor: "#1F2937",
                      color: "white",
                      padding: "0.55vw 0.75vw",
                      borderRadius: "0.35vw",
                      fontSize: "0.63vw",
                      lineHeight: "1.7",
                      boxShadow: "0 0.2vw 0.6vw rgba(0,0,0,0.2)",
                      pointerEvents: "none",
                    }}
                  >
                    {hasAttendees && (
                      <div>
                        <span style={{ color: "#9CA3AF" }}>Attendees: </span>
                        {attendeeNames.join(", ")}
                      </div>
                    )}
                    {hasLink && (
                      <div style={{ wordBreak: "break-all" }}>
                        <span style={{ color: "#9CA3AF" }}>Link: </span>
                        <span style={{ color: "#60A5FA" }}>{meeting.link}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

// ─── MAIN PAGE ────────────────────────────────────────────────────────────────
const Personal = () => {
  const cachedDashboard = useMemo(() => {
    try {
      const saved = sessionStorage.getItem("fisto_dashboard_cache");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  }, []);

  const [stats, setStats] = useState(() => cachedDashboard?.stats || {
    employees: 0,
    overall: 0,
    completed: 0,
    ongoing: 0,
    delayed: 0,
    overdue: 0,
    hold: 0,
  });
  const [allEmployees, setAllEmployees] = useState(() => cachedDashboard?.allEmployees || []);
  const [unscheduledTask, setUnscheduledTask] = useState(() => cachedDashboard?.unscheduledTask || []);
  const [dayTask, setDayTask] = useState(() => cachedDashboard?.dayTask || []);
  const [taskEmployees, setTaskEmployees] = useState(() => cachedDashboard?.taskEmployees || []);
  const [approvedLeaves, setApprovedLeaves] = useState(() => cachedDashboard?.approvedLeaves || []);
  const [assignedEmployeeIds, setAssignedEmployeeIds] = useState(() => cachedDashboard?.assignedEmployeeIds || []);
  const [loadingTasks, setLoadingTasks] = useState(() => !cachedDashboard?.hasTasks);
  const [loadingStats, setLoadingStats] = useState(() => !cachedDashboard?.hasStats);
  const [error, setError] = useState(null);
  const [isMeetingsMinimized, setIsMeetingsMinimized] = useState(() => {
    try {
      return localStorage.getItem("fisto_meetings_minimized") === "true";
    } catch (_) {
      return false;
    }
  });

  const toggleMeetingsMinimized = () => {
    setIsMeetingsMinimized((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("fisto_meetings_minimized", String(next));
      } catch (_) {}
      return next;
    });
  };

  const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
  const memoizedEmployees = useMemo(() => taskEmployees, [taskEmployees]);

  const saveCache = (updater) => {
    try {
      const existing = JSON.parse(sessionStorage.getItem("fisto_dashboard_cache") || "{}");
      const updated = updater(existing);
      sessionStorage.setItem("fisto_dashboard_cache", JSON.stringify(updated));
    } catch (_) {}
  };

  useEffect(() => {
    let active = true;

    const fetchTasksData = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/tasks/dashboard`);
        if (!res.ok) throw new Error("Tasks fetch failed");
        const tasksData = await res.json();
        if (!active) return;

        setUnscheduledTask(tasksData.unscheduledTask || []);
        setDayTask(tasksData.dayTask || []);
        setTaskEmployees(tasksData.employees || []);
        setAllEmployees(tasksData.allEmployees || tasksData.employees || []);
        setApprovedLeaves(tasksData.approvedLeaves || []);
        setAssignedEmployeeIds(tasksData.assignedEmployeeIds || []);

        if (tasksData.activeEmployeeCount !== undefined) {
          setStats((prev) => ({
            ...prev,
            employees: tasksData.activeEmployeeCount,
          }));
        }

        saveCache((prev) => ({
          ...prev,
          hasTasks: true,
          unscheduledTask: tasksData.unscheduledTask || [],
          dayTask: tasksData.dayTask || [],
          taskEmployees: tasksData.employees || [],
          allEmployees: tasksData.allEmployees || tasksData.employees || [],
          approvedLeaves: tasksData.approvedLeaves || [],
          assignedEmployeeIds: tasksData.assignedEmployeeIds || [],
          stats: {
            ...(prev.stats || {}),
            ...(tasksData.activeEmployeeCount !== undefined ? { employees: tasksData.activeEmployeeCount } : {}),
          },
        }));
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoadingTasks(false);
      }
    };

    const fetchStatsData = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/analytics/overview`);
        if (!res.ok) throw new Error("Stats fetch failed");
        const statsData = await res.json();
        if (!active) return;

        const s = statsData.data?.overallStats || {};
        const newStats = {
          overall:
            (s.completed || 0) +
            (s.ongoing || 0) +
            (s.delayed || 0) +
            (s.overdue || 0) +
            (s.hold || 0),
          completed: s.completed || 0,
          ongoing: s.ongoing || 0,
          delayed: s.delayed || 0,
          overdue: s.overdue || 0,
          hold: s.hold || 0,
        };

        setStats((prev) => ({
          ...prev,
          ...newStats,
        }));

        saveCache((prev) => ({
          ...prev,
          hasStats: true,
          stats: {
            ...(prev.stats || {}),
            ...newStats,
          },
        }));
      } catch (err) {
        if (active) console.error("Stats fetch error:", err);
      } finally {
        if (active) setLoadingStats(false);
      }
    };

    // Independent parallel fetching so each renders as soon as ready
    fetchTasksData();
    fetchStatsData();

    // Attach trigger to re-fetch when leave is marked/removed
    window.refreshDashboardTasks = () => {
      fetchTasksData();
    };

    const interval = setInterval(() => {
      fetchTasksData();
      fetchStatsData();
    }, 30000);

    return () => {
      active = false;
      delete window.refreshDashboardTasks;
      clearInterval(interval);
    };
  }, [API_BASE_URL]);

  return (
    <div className="flex flex-col gap-[1.5vh] h-full w-full pb-[1vh]">
      <div className="flex justify-between w-full flex-none">
        {statsDataConfig.map((s, idx) => (
          <StatCard
            key={s.type}
            animationDelay={`${idx * 0.1}s`}
            value={
              (loadingStats && s.type !== "employees") ||
              (loadingTasks && s.type === "employees") ? (
                <div className="h-5 w-8 bg-gray-200 rounded animate-pulse inline-block" />
              ) : (
                stats[s.type]
              )
            }
            label={s.title}
            color={s.color}
            icon={s.icon}
            iconColor={s.iconColor}
          />
        ))}
      </div>
      {error && (
        <div className="text-red-500 text-[0.8vw] bg-red-100 p-2 rounded">
          Error: {error}
        </div>
      )}
      <div className="grid grid-cols-3 gap-[1vw] flex-1 min-h-[72vh]">
        {/* Column 1: Today's Tasks */}
        <div className="h-full min-h-[72vh]">
          <TodayTasksCard
            loading={loadingTasks}
            apiBaseUrl={API_BASE_URL}
            unscheduledTask={unscheduledTask}
            dayTask={dayTask}
            employees={memoizedEmployees}
            allEmployees={allEmployees}
            approvedLeaves={approvedLeaves}
            assignedEmployeeIds={assignedEmployeeIds}
            onRefreshTasks={() => {
              if (window.refreshDashboardTasks) window.refreshDashboardTasks();
            }}
          />
        </div>

        {/* Column 2: Celebrations (Takes full height if meetings is minimized) */}
        <div className="flex flex-col gap-[1.5vh] h-full min-h-0">
          <div className="flex-1 min-h-0 h-full">
            <CelebrationsCard apiBaseUrl={API_BASE_URL} isExpanded={isMeetingsMinimized} />
          </div>
          {!isMeetingsMinimized && (
            <div className="h-[38%] flex-none">
              <AnnouncementCard apiBaseUrl={API_BASE_URL} />
            </div>
          )}
        </div>

        {/* Column 3: Meetings & Announcements when minimized */}
        <div className="flex flex-col gap-[1.5vh] h-full min-h-0">
          {isMeetingsMinimized && (
            <div className="flex-1 min-h-0">
              <AnnouncementCard apiBaseUrl={API_BASE_URL} />
            </div>
          )}
          <div className={isMeetingsMinimized ? "flex-none" : "h-full min-h-0"}>
            <MeetingsCard
              apiBaseUrl={API_BASE_URL}
              isMinimized={isMeetingsMinimized}
              onToggleMinimize={toggleMeetingsMinimized}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default Personal;
