// ─── NotificationsCenter.jsx ─────────────────────────────────────────────────
import { useEffect, useState, useRef } from "react";
import axios from "axios";
import { ENDPOINTS, apiUrl } from "./api";

export default function NotificationsCenter() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const previousUnreadCountRef = useRef(0);
  const audioContextRef = useRef(null);

  const playNotificationSound = () => {
    try {
      if (!audioContextRef.current)
        audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
      const ctx = audioContextRef.current;
      const gain = ctx.createGain();
      gain.connect(ctx.destination);

      [[800, 0], [1000, 0.15], [1200, 0.3]].forEach(([freq, delay]) => {
        const osc = ctx.createOscillator();
        osc.connect(gain);
        osc.frequency.value = freq;
        osc.start(ctx.currentTime + delay);
        osc.stop(ctx.currentTime + delay + 0.1);
      });

      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.5);
    } catch (err) {
      console.error("Error playing notification sound:", err);
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 10000);
    return () => clearInterval(interval);
  }, []);

  const fetchNotifications = async () => {
    try {
      const { data } = await axios.get(ENDPOINTS.notifications, { withCredentials: true });
      const currentUnread = data.filter((n) => !n.read).length;
      if (soundEnabled && currentUnread > previousUnreadCountRef.current && previousUnreadCountRef.current > 0)
        playNotificationSound();
      previousUnreadCountRef.current = currentUnread;
      setNotifications(data);
      setError("");
    } catch (err) {
      setError("Failed to load notifications");
    } finally {
      setLoading(false);
    }
  };

  const markAsRead = async (id) => {
    try {
await axios.put(apiUrl(`/api/notifications/${id}/read`), {}, { withCredentials: true });      setNotifications((prev) => prev.map((n) => n._id === id ? { ...n, read: true } : n));
    } catch (err) {
      console.error("Error marking as read:", err);
    }
  };

  const deleteNotification = async (id) => {
    try {
      await axios.delete(apiUrl(`/api/notifications/${id}`), { withCredentials: true });
      setNotifications((prev) => prev.filter((n) => n._id !== id));
    } catch (err) {
      console.error("Error deleting notification:", err);
    }
  };

  if (loading) return <div className="text-center p-6"><p className="text-gray-500 dark:text-gray-400">Loading notifications...</p></div>;

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold dark:text-white sm:text-xl">Customer Contact Requests</h2>
        <div className="flex items-center gap-4">
          <span className="bg-blue-100 text-blue-800 text-sm font-semibold px-3 py-1 rounded-full dark:bg-blue-900 dark:text-blue-200">
            {notifications.filter((n) => !n.read).length} New
          </span>
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`px-3 py-1 rounded text-sm font-semibold transition cursor-pointer  ${soundEnabled ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" : "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300"}`}
          >
            {soundEnabled ? "🔔 ON" : "🔇 OFF"}
          </button>
        </div>
      </div>

      {error && <div className="p-4 bg-red-100 text-red-700 rounded dark:bg-red-900 dark:text-red-200">{error}</div>}

      {notifications.length === 0 ? (
        <div className="text-center p-8 bg-gray-50 rounded-lg dark:bg-gray-800">
          <p className="text-gray-500 dark:text-gray-400">No notifications yet</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((notif) => (
            <div key={notif._id} className={`p-4 rounded-lg border-l-4 transition-all ${notif.read ? "border-gray-300 bg-gray-50 dark:bg-gray-800 dark:border-gray-600" : "border-blue-500 bg-blue-50 dark:bg-blue-900/20 dark:border-blue-600"}`}>
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <h3 className={`font-semibold ${notif.read ? "text-gray-600 dark:text-gray-400" : "text-blue-900 dark:text-blue-200"}`}>{notif.title}</h3>
                  <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">{notif.message}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-500 mt-2">{new Date(notif.createdAt).toLocaleString()}</p>
                </div>
                <div className="flex gap-2 ml-4">
                  {!notif.read && (
                    <button onClick={() => markAsRead(notif._id)} className="px-3 py-1 text-xs bg-blue-500 text-white rounded hover:bg-blue-600 transition">
                      Mark Read
                    </button>
                  )}
                  <button onClick={() => deleteNotification(notif._id)} className="px-3 py-1 text-xs bg-red-500 text-white rounded hover:bg-red-600 transition">
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}