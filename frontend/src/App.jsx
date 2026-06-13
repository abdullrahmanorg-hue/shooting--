import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { apiUrl } from "./commponent/api";

import About from "./pages/About";
import ContactPage from "./pages/ContactPage";
import Shop from "./pages/Shop";
import Nav from "./commponent/Nav";
import LoginPage from "./pages/LoginPage";
import Home from "./pages/Home";
import AdminLayout from "./pages/AdminLayout";
import Dashboard from "./commponent/Dashboard";
import ProductsPage from "./commponent/ProductsPage";
import CustomersPage from "./commponent/CustomersPage";
import HeroAdmin from "./commponent/HeroAdmin";
import RegisterForm from "./commponent/RegisterForm";
import ProtectedRoute from "./commponent/ProtectedRoute";
import NotificationsPage from "./pages/NotificationsPage";

function AppRoutes() {

  // ✅ user state (مهم لل auth system)
  const [user, setUser] = useState(undefined);

  const location = useLocation();

  // ✅ check auth عند فتح الموقع
  useEffect(() => {

    const checkAuth = async () => {

      try {

        const res = await fetch(apiUrl("/api/me"), {
          credentials: "include"
        });

        if (!res.ok) {
          setUser(null);
          return;
        }

        const data = await res.json();

        setUser(data.user);

      } catch {

        setUser(null);

      }

    };

    checkAuth();

  }, []);

  // ✅ اخفاء navbar في admin و login
  const hideNav =
    location.pathname.startsWith("/admin") ||
    location.pathname === "/login" ||
    location.pathname === "/register";

  return (

    <>

      {!hideNav && <Nav user={user} setUser={setUser} />}

      <Routes>

        <Route path="/" element={<Home />} />

        <Route path="/about" element={<About />} />

        <Route path="/shop" element={<Shop />} />

        <Route path="/contact" element={<ContactPage />} />

        <Route path="/contact-me" element={<ContactPage />} />

        {/* ✅ بعت setUser عشان login يقدر يحدث auth */}
        <Route path="/login" element={<LoginPage setUser={setUser} />} />

        <Route path="/register" element={<RegisterForm />} />

        {/* ✅ التعديل المهم هنا */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute user={user} adminOnly={true}>
              
              {/* ✅ بعت setUser لل admin */}
              <AdminLayout setUser={setUser}/>

            </ProtectedRoute>
          }
        >

          <Route index element={<Navigate to="dashboard" replace />} />

          <Route path="dashboard" element={<Dashboard />} />

          <Route path="products" element={<ProductsPage />} />

          <Route path="hero" element={<HeroAdmin />} />

          <Route path="customers" element={<CustomersPage />} />

          <Route path="notifications" element={<NotificationsPage />} />

        </Route>

        <Route
          path="*"
          element={
            <h1 className="flex justify-center items-center h-dvh font-bold">
              Error 404 || Page not found 😢
            </h1>
          }
        />

      </Routes>

    </>

  );

}

export default function App() {

  return (

    <div className="w-full overflow-hidden dark:bg-black dark:text-white">

      <BrowserRouter>

        <AppRoutes />

      </BrowserRouter>

    </div>

  );

}