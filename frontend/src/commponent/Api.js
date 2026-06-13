// ============================================================
//  src/api.js  —  Single source of truth for all API calls
// ============================================================

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";
/**
 * All endpoints in one place.
 * Change the base URL in .env → everything updates automatically.
 *
 * Usage:
 *   import { API_BASE, ENDPOINTS, apiUrl } from "@/api";
 *
 *   // 1. Raw base
 *   axios.get(`${API_BASE}/api/products`)
 *
 *   // 2. Pre-built endpoint strings
 *   axios.get(ENDPOINTS.products)
 *
 *   // 3. Dynamic segments
 *   axios.put(apiUrl(`/api/notifications/${id}`))
 */

export { API_BASE };

export const ENDPOINTS = {
  // ── Auth ────────────────────────────────────────────────
  login: `${API_BASE}/api/login`,
  register: `${API_BASE}/api/register`,
  logout: `${API_BASE}/api/logout`,

  // ── Admin ───────────────────────────────────────────────
  adminStats: `${API_BASE}/api/admin/stats`,
  notifications: `${API_BASE}/api/notifications`,

  // ── Public ──────────────────────────────────────────────
  products: `${API_BASE}/api/products`,
  customers: `${API_BASE}/api/customers`,
  hero: `${API_BASE}/api/hero`,
};

/**
 * @param {string} path  – must start with "/"
 * @returns {string}
 */
export const apiUrl = (path) => `${API_BASE}${path}`;
