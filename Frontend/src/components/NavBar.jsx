import { useState, useEffect, useRef, useCallback } from "react";
import { Clock } from "lucide-react";
import NotificationIcon from "../assets/NavIcons/Notification.svg";
import RegisterPage from "../components/EmployeeManagement/ManagementLayout";
import ProfilePage from "../components/Profile";
import Attendance from "../components/Attendance";
import Notification from "./Notification/NotificationsModal";
import LoginIcon from "../assets/NavIcons/Login.webp";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const isMissedAttendanceNotification = (n) => {
  if (!n) return false;
  const type = (n.type || "").toLowerCase();
  const reqType = (n.requestType || "").toLowerCase();
  const dataType = (n.data?.type || "").toLowerCase();
  return (
    type === "missed_attendance" ||
    reqType === "missed_attendance_request" ||
    dataType === "missed_attendance"
  );
};

export default function NavBar({ type, socketData }) {
  const [user, setUser] = useState(null);
  const [openRegister, setOpenRegister] = useState(false);
  const [openProfile, setOpenProfile] = useState(false);
  const [openAttendance, setOpenAttendance] = useState(false);
  const [openMissedDirectly, setOpenMissedDirectly] = useState(false);
  const [openMissedNotifications, setOpenMissedNotifications] = useState(false);
  const [activeMissedStatusMap, setActiveMissedStatusMap] = useState(null);
  const [canViewNotifications, setCanViewNotifications] = useState(true);
  const [openNotifications, setOpenNotifications] = useState(false);
  const notificationRef = useRef(null);
  const missedNotificationRef = useRef(null);

  // Get notification data from socketData prop and separate missed attendance
  const allNotifications = socketData?.notifications || [];
  const missedAttendanceNotifications = allNotifications
    .filter((n) => {
      if (!isMissedAttendanceNotification(n)) return false;
      if ((n.status || "").toLowerCase() === "cancelled") return false;
      // If we have fetched active missed attendance records, hide any cancelled/deleted ones
      if (activeMissedStatusMap !== null) {
        const reqId = n.data?.requestId ?? n.requestId;
        if (reqId !== undefined && reqId !== null) {
          return activeMissedStatusMap.has(String(reqId));
        }
      }
      return true;
    })
    .map((n) => {
      const reqId = n.data?.requestId ?? n.requestId;
      if (activeMissedStatusMap !== null && reqId !== undefined && reqId !== null) {
        const liveStatus = activeMissedStatusMap.get(String(reqId));
        if (liveStatus) {
          return {
            ...n,
            status: liveStatus,
            data: n.data ? { ...n.data, status: liveStatus } : n.data,
          };
        }
      }
      return n;
    });
  const generalNotifications = allNotifications.filter(
    (n) => !isMissedAttendanceNotification(n)
  );
  const unreadCount = generalNotifications.filter((n) => !n.read).length;
  // Show count of missed attendance requests until they are approved or rejected
  const missedPendingCount = missedAttendanceNotifications.filter((n) => {
    const reqId = n.data?.requestId ?? n.requestId;
    if (activeMissedStatusMap !== null && reqId !== undefined && reqId !== null) {
      return activeMissedStatusMap.get(String(reqId)) === "pending";
    }
    const status = (n.status || n.data?.status || "pending").toLowerCase();
    return status === "pending";
  }).length;
  const isConnected = socketData?.isConnected || false;

  const storedUser =
    localStorage.getItem("user") || sessionStorage.getItem("user");

  useEffect(() => {
    const storedUserData =
      sessionStorage.getItem("user") || localStorage.getItem("user");
    if (storedUserData) {
      const parsed = JSON.parse(storedUserData);
      setUser(parsed);

      // If we just logged in (flag set by Login), trigger a refresh and open modal
      try {
        const just = sessionStorage.getItem("justLoggedIn");
        if (just) {
          if (socketData?.refreshNotifications) socketData.refreshNotifications();
          setOpenNotifications(true);
          sessionStorage.removeItem("justLoggedIn");
        }
      } catch (e) {
        console.warn("NavBar: justLoggedIn handling failed:", e);
      }
    }
  }, []);

  // Open notifications modal and refresh notifications when user logs in
  useEffect(() => {
    const onLogin = (ev) => {
      try {
        if (socketData?.refreshNotifications) socketData.refreshNotifications();
      } catch (e) {
        console.warn("NavBar: refreshNotifications failed:", e);
      }
      setOpenNotifications(true);
    };

    const onSigninClick = (ev) => {
      // open modal immediately when sign-in button clicked
      setOpenNotifications(true);
    };

    window.addEventListener("user-logged-in", onLogin);
    window.addEventListener("user-signin-clicked", onSigninClick);
    return () => {
      window.removeEventListener("user-logged-in", onLogin);
      window.removeEventListener("user-signin-clicked", onSigninClick);
    };
  }, [socketData]);

  const userRole = user?.role || "";

  const handleRegister = () => setOpenRegister((prev) => !prev);
  const handleProfile = () => setOpenProfile((prev) => !prev);
  const handleNotifications = () => {
    setOpenMissedNotifications(false);
    setOpenNotifications((prev) => !prev);
  };
  const handleAttendance = () => {
    setOpenMissedDirectly(false);
    setOpenAttendance((prev) => !prev);
  };
  const handleMissedNotifications = () => {
    setOpenNotifications(false);
    setOpenMissedNotifications((prev) => !prev);
  };

  const fetchActiveMissedIds = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/attendance/missed-attendance`);
      const data = await res.json();
      if (data?.status && Array.isArray(data.data)) {
        const statusMap = new Map(
          data.data.map((r) => [String(r.id), (r.status || "pending").toLowerCase()])
        );
        setActiveMissedStatusMap(statusMap);
      }
    } catch (err) {
      console.warn("NavBar: failed to fetch active missed attendance IDs:", err);
    }
  }, []);

  useEffect(() => {
    fetchActiveMissedIds();
    const onUpdated = () => {
      fetchActiveMissedIds();
      if (socketData?.refreshNotifications) {
        socketData.refreshNotifications();
      }
    };
    window.addEventListener("missed-attendance-updated", onUpdated);
    return () => window.removeEventListener("missed-attendance-updated", onUpdated);
  }, [socketData, fetchActiveMissedIds]);

  useEffect(() => {
    const checkNotificationAccess = async () => {
      try {
        const raw = localStorage.getItem("user") || sessionStorage.getItem("user");
        if (!raw) return;
        const parsed = JSON.parse(raw);
        const desig = parsed?.designation;
        const empId = parsed?.userName || parsed?.employee_id;
        if (!desig) return;
        const params = new URLSearchParams({ designation: desig });
        if (empId) params.set("employee_id", empId);
        const res = await fetch(`${API_BASE_URL}/role-access/my-permissions?${params.toString()}`);
        const data = await res.json();
        const perms = data?.permissions || data?.data;
        if (perms && Object.prototype.hasOwnProperty.call(perms, "/notifications")) {
          setCanViewNotifications(Boolean(perms["/notifications"]));
        }
      } catch (err) {
        console.warn("NavBar: failed to check notification permission:", err);
      }
    };
    checkNotificationAccess();
  }, []);

  useEffect(() => {
    function handleClickOutside(event) {
      if (
        notificationRef.current &&
        !notificationRef.current.contains(event.target)
      ) {
        setOpenNotifications(false);
      }
      if (
        missedNotificationRef.current &&
        !missedNotificationRef.current.contains(event.target)
      ) {
        setOpenMissedNotifications(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  return (
    <>
      <div className={`sticky top-0 py-[0.3vw] ${openNotifications || openMissedNotifications ? "z-[1000]" : "z-40"} min-h-[6vh] max-h-[6vh]`}>
        <div className="flex justify-between items-start">
          <div className="text-[1vw] ml-[0.3vw] font-semibold text-gray-700">
            {type}
          </div>
          <div className={`flex gap-[0.8vw] items-center`}>
            <div className="flex items-center space-x-3 bg-white border border-gray-300 rounded-full px-[0.4vw] py-[0.33vw] hover:shadow-md hover:border-gray-400 transition-all duration-200">
              <div
                title="Mark Attendance"
                className="w-[1.5vw] h-[1.5vw] cursor-pointer hover:scale-110 transition-transform duration-200 rounded-full flex items-center justify-center text-[1vw] font-bold"
                onClick={handleAttendance}
              >
                <img src={LoginIcon} alt="Login" />
              </div>

              <div
                className="relative"
                ref={missedNotificationRef}
                title="Missed Attendance Notifications"
              >
                <div
                  className="w-[1.6vw] h-[1.6vw] cursor-pointer hover:scale-110 transition-transform duration-200 rounded-full flex items-center justify-center text-gray-700 hover:text-blue-600"
                  onClick={handleMissedNotifications}
                >
                  <Clock className="w-[1.35vw] h-[1.35vw]" />
                </div>
                {missedPendingCount > 0 && (
                  <span className="absolute -top-[0.4vw] -right-[0.4vw] flex items-center justify-center h-[1.1vw] min-w-[1.1vw] px-[0.2vw] bg-amber-500 text-white text-[0.6vw] font-bold rounded-full leading-none pointer-events-none">
                    {missedPendingCount}
                  </span>
                )}
                {openMissedNotifications && (
                  <Notification
                    title="Missed Attendance"
                    hideTabs={true}
                    onClose={() => setOpenMissedNotifications(false)}
                    notifications={missedAttendanceNotifications}
                    onMarkAsRead={socketData?.markAsRead}
                    onClear={socketData?.clearNotification}
                    onClearAll={() => {
                      const clearable = missedAttendanceNotifications.filter((n) => {
                        const s = (n.status || n.data?.status || "").toLowerCase();
                        return s === "approved" || s === "rejected";
                      });
                      clearable.forEach((n) => socketData?.clearNotification?.(n.id));
                    }}
                    refreshNotifications={socketData?.refreshNotifications}
                  />
                )}
              </div>

              {canViewNotifications && (
                <div className="relative" ref={notificationRef} title="Notification">
                  <img
                    src={NotificationIcon}
                    alt="Notification"
                    className="w-[1.7vw] h-[1.7vw] rounded-full cursor-pointer hover:scale-110 transition-transform duration-200"
                    title="Notifications"
                    onClick={handleNotifications}
                  />
                  {/* Show unread count badge */}
                  {unreadCount > 0 && (
                    <span className="absolute -top-[0.4vw] -right-[0.4vw] flex items-center justify-center h-[1.2vw] min-w-[1.2vw] px-[0.2vw] bg-red-500 text-white text-[0.65vw] font-bold rounded-full leading-none pointer-events-none">
                      {unreadCount}
                    </span>
                  )}

                  {/* Connection indicator (optional) */}
                  {isConnected && (
                    <span className="absolute bottom-0 right-0 w-[0.4vw] h-[0.4vw] bg-green-500 rounded-full border-2 border-white"></span>
                  )}

                  {/* Notification Modal with all props */}
                  {openNotifications && (
                    <Notification
                      onClose={() => setOpenNotifications(false)}
                      notifications={generalNotifications}
                      onMarkAsRead={socketData?.markAsRead}
                      onClear={socketData?.clearNotification}
                      onClearAll={socketData?.clearAllNotifications}
                      refreshNotifications={socketData?.refreshNotifications}
                    />
                  )}
                </div>
              )}

              {(() => {
                const user = storedUser ? JSON.parse(storedUser) : null;
                const hasProfile = user?.profile;
                return (
                  <div
                    className="relative w-[1.7vw] h-[1.7vw] cursor-pointer hover:scale-110 transition-transform duration-200"
                    title="Profile"
                  >
                    {hasProfile && (
                      <img
                        src={import.meta.env.VITE_API_BASE_URL1 + user.profile}
                        alt={user.employeeName}
                        className="w-full h-full rounded-full object-cover shadow-sm"
                        onClick={() => handleProfile()}
                        onError={(e) => {
                          e.target.style.display = "none";
                          e.target.nextSibling.classList.remove("hidden");
                        }}
                      />
                    )}
                    <div
                      className={`absolute inset-0 bg-gray-800 text-white rounded-full flex items-center justify-center font-medium text-[0.9vw] ${
                        hasProfile ? "hidden" : ""
                      }`}
                      onClick={() => handleProfile()}
                    >
                      {user?.employeeName?.[0]?.toUpperCase() || "?"}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      </div>

      {openRegister && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm py-6 px-2">
          <div className="rounded-xl w-[85%] h-[95%] shadow-xl flex flex-col items-center bg-[#e9effc] relative overflow-hidden">
            <RegisterPage onclose={handleRegister} />
          </div>
        </div>
      )}

      {openProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm py-6 px-2">
          <div className="rounded-xl w-[40vw] h-[95%] shadow-xl flex flex-col items-center bg-[#e9effc] relative overflow-hidden">
            <ProfilePage onclose={handleProfile} />
          </div>
        </div>
      )}

      {openAttendance && (
        <div className="fixed inset-0 z-50">
          <Attendance
            onClose={() => {
              setOpenAttendance(false);
              setOpenMissedDirectly(false);
              if (socketData?.refreshNotifications) {
                socketData.refreshNotifications();
              }
            }}
            initialOpenMissed={openMissedDirectly}
          />
        </div>
      )}
    </>
  );
}
