import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { apiClient } from "../lib/apiClient";

const Login = () => {
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const [err, setErr] = useState("");

  const { login } = useAuth();
  const navigate = useNavigate();

  // Calendar Grid Data Structure (7 columns x 5 rows)
  const calendarDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  
  // August 2026 dates (August 1st is Saturday -> 5 padding cells from previous month)
  const calendarDates = [
    { day: 27, currentMonth: false }, { day: 28, currentMonth: false }, { day: 29, currentMonth: false }, { day: 30, currentMonth: false }, { day: 31, currentMonth: false }, { day: 1, currentMonth: true }, { day: 2, currentMonth: true },
    { day: 3, currentMonth: true, hasDot: true }, { day: 4, currentMonth: true }, { day: 5, currentMonth: true, hasDot: true }, { day: 6, currentMonth: true }, { day: 7, currentMonth: true }, { day: 8, currentMonth: true }, { day: 9, currentMonth: true },
    { day: 10, currentMonth: true }, { day: 11, currentMonth: true, isToday: true }, { day: 12, currentMonth: true, hasDot: true }, { day: 13, currentMonth: true }, { day: 14, currentMonth: true }, { day: 15, currentMonth: true }, { day: 16, currentMonth: true },
    { day: 17, currentMonth: true, hasDot: true }, { day: 18, currentMonth: true }, { day: 19, currentMonth: true }, { day: 20, currentMonth: true }, { day: 21, currentMonth: true, hasDot: true }, { day: 22, currentMonth: true }, { day: 23, currentMonth: true },
    { day: 24, currentMonth: true }, { day: 25, currentMonth: true }, { day: 26, currentMonth: true, hasDot: true }, { day: 27, currentMonth: true }, { day: 28, currentMonth: true }, { day: 29, currentMonth: true }, { day: 30, currentMonth: true }
  ];

  // Stagger Animations for Dates
  const gridContainerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.03,
        delayChildren: 0.2
      }
    }
  };

  const dayItemVariants = {
    hidden: { opacity: 0, scale: 0.8, y: 5 },
    visible: { opacity: 1, scale: 1, y: 0 }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      const response = await apiClient.post("/api/v1/auth/login", formData);

      let meData;
      try {
        meData = await apiClient.get("/api/v1/auth/me");
      } catch (meErr) {
        if (meErr?.status === 401) {
          setErr("Your browser is blocking cookies for this site.");
          return;
        }
        throw meErr;
      }

      login(meData.userData || response.userData);
      navigate("/dashboard");
    } catch (err) {
      if (err?.code === "NETWORK_ERROR") {
        setErr("Unable to connect. Please check your internet connection.");
      } else {
        setErr(err?.message || "Login failed");
      }
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.6 }}
      className="min-h-screen w-full bg-[#f0fdfa] flex items-center justify-center p-0 md:p-6 font-sans text-slate-800"
    >
      <div className="w-full max-w-6xl min-h-screen md:min-h-[700px] bg-white md:rounded-3xl shadow-2xl shadow-teal-900/10 border border-teal-100/50 overflow-hidden flex flex-col md:flex-row">
        
        {/* Left Form Panel */}
        <div className="w-full md:w-1/2 p-8 sm:p-12 flex flex-col justify-between bg-white">
          <div className="my-auto py-8 max-w-sm w-full mx-auto">
            {/* Form Header */}
            <div className="text-center mb-8">
              <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight mb-2">
                Welcome back
              </h2>
              <p className="text-xs text-slate-500">
                Enter your credentials to access your habit dashboard
              </p>
            </div>

            {/* Error Display */}
            {err && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-medium text-center"
              >
                {err}
              </motion.div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  placeholder="name@example.com"
                  required
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-400 focus:border-transparent transition-all"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-semibold text-teal-600 hover:text-teal-700 transition-colors"
                  >
                    Forgot password?
                  </Link>
                </div>
                <input
                  type="password"
                  placeholder="••••••••"
                  required
                  value={formData.password}
                  onChange={(e) =>
                    setFormData({ ...formData, password: e.target.value })
                  }
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-400 focus:border-transparent transition-all"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3.5 px-4 bg-teal-400 hover:bg-teal-500 text-slate-950 font-bold text-sm rounded-xl transition-all shadow-md shadow-teal-400/20 active:scale-[0.99] mt-2"
              >
                Sign In
              </button>
            </form>

            <p className="text-center text-xs text-slate-500 mt-6">
              Don't have an account?{" "}
              <Link
                to="/register"
                className="font-semibold text-teal-600 hover:text-teal-700 transition-colors"
              >
                Sign up
              </Link>
            </p>
          </div>

          {/* Footer */}
          <div className="text-center md:text-left text-[11px] text-slate-400 flex flex-col sm:flex-row justify-between gap-2 pt-4">
            <p>© {new Date().getFullYear()} HabitFlow Technologies Inc.</p>
            <div className="flex justify-center gap-4">
              <a href="#privacy" className="hover:text-slate-600 transition-colors">
                Privacy
              </a>
              <a href="#terms" className="hover:text-slate-600 transition-colors">
                Terms
              </a>
            </div>
          </div>
        </div>

        {/* Right Flat 2D Calendar Panel (Only visible on md+ / Desktop) */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          className="hidden md:flex md:w-1/2 bg-[#edf9f8] p-8 sm:p-12 flex-col items-center justify-center relative overflow-hidden border-l border-teal-100/60"
        >
          {/* Ambient Glow Orbs */}
          <div className="absolute top-1/4 left-1/4 w-64 h-64 bg-teal-300/30 rounded-full blur-3xl pointer-events-none"></div>
          <div className="absolute bottom-1/4 right-1/4 w-64 h-64 bg-cyan-300/30 rounded-full blur-3xl pointer-events-none"></div>

          {/* Large Glassmorphism Calendar Card */}
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="relative w-full max-w-md bg-white/80 backdrop-blur-sm rounded-3xl p-6 sm:p-8 shadow-xl shadow-teal-900/10 border border-white/80"
          >
            {/* Header: Month & Year */}
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="font-extrabold text-slate-900 text-xl sm:text-2xl tracking-tight">
                  August 2026
                </h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Consistency Overview
                </p>
              </div>

              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-teal-50 border border-teal-100 text-xs font-semibold text-teal-700">
                <span className="w-2 h-2 rounded-full bg-teal-400 animate-pulse"></span>
                Active Track
              </div>
            </div>

            {/* Days Header Row */}
            <div className="grid grid-cols-7 text-center mb-3">
              {calendarDays.map((day, idx) => (
                <span key={idx} className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  {day}
                </span>
              ))}
            </div>

            {/* Dates Grid with Staggered Fade-in */}
            <motion.div
              variants={gridContainerVariants}
              initial="hidden"
              animate="visible"
              className="grid grid-cols-7 gap-y-2 justify-items-center text-center"
            >
              {calendarDates.map((item, idx) => (
                <motion.div
                  key={idx}
                  variants={dayItemVariants}
                  className="flex flex-col items-center justify-center relative w-9 h-10"
                >
                  {/* Today's Circle vs Regular Date */}
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold transition-all ${
                      item.isToday
                        ? "bg-teal-400 text-slate-950 font-bold shadow-md shadow-teal-400/30"
                        : item.currentMonth
                        ? "text-slate-700"
                        : "text-slate-300"
                    }`}
                  >
                    {item.day}
                  </div>

                  {/* Habit Completion Dot Badge */}
                  {item.hasDot && (
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-400 absolute bottom-0 shadow-sm"></span>
                  )}
                </motion.div>
              ))}
            </motion.div>
          </motion.div>

          {/* Right Panel Tagline */}
          <div className="text-center mt-8 z-10">
            <span className="inline-block px-3 py-1 rounded-full text-[11px] font-semibold text-teal-700 bg-teal-100/80 border border-teal-200/60 mb-3">
              measure what matters
            </span>
            <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Build Better Habits, Daily
            </h3>
            <p className="text-xs text-slate-600 mt-2 max-w-xs mx-auto leading-relaxed">
              Track your progress, visualize your growth, and stay consistent with HabitFlow.
            </p>
          </div>
        </motion.div>

      </div>
    </motion.div>
  );
};

export default Login;