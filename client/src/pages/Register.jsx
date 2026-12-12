import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import API_URL from '../api/config';

const Register = () => {
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: ''
  })
  const [err, setErr] = useState(null)
  const navigate = useNavigate()

  const chartData = [
    { day: "M", height: "55%" },
    { day: "T", height: "38%" },
    { day: "W", height: "78%", highlighted: true },
    { day: "T", height: "62%" },
    { day: "F", height: "82%" },
    { day: "S", height: "54%" },
    { day: "S", height: "35%" },
  ];

  const handleSubmit = async (e) => {
    e.preventDefault()

    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
      const res = await fetch(`${API_URL}/api/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({ ...formData, timezone })
      })

      const response = await res.json()

      if (!res.ok) {
        setErr(response.error?.message || response.message || 'Registration failed');
        return
      }

      navigate('/login')

    } catch {
      setErr('Unable to connect to the internet')
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.6 }}
      className="min-h-screen w-full bg-[#f0fdfa] flex items-center justify-center p-0 md:p-6 font-sans text-slate-800"
    >
      <div className="w-full max-w-6xl min-h-screen md:min-h-[700px] bg-white md:rounded-3xl shadow-2xl shadow-teal-900/10 border border-teal-100/50 overflow-hidden flex flex-col md:flex-row">
        
        {/* Left Animated Graph Panel (Flipped: Only visible on md+ / Desktop) */}
        <motion.div
          initial={{ x: "-100%", opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          className="hidden md:flex md:w-1/2 bg-[#edf9f8] p-8 sm:p-12 flex-col items-center justify-center relative overflow-hidden border-r border-teal-100/60"
        >
          <div className="absolute top-1/4 left-1/4 w-64 h-64 bg-teal-300/30 rounded-full blur-3xl pointer-events-none"></div>
          <div className="absolute bottom-1/4 right-1/4 w-64 h-64 bg-cyan-300/30 rounded-full blur-3xl pointer-events-none"></div>

          {/* Glass Graph Card */}
          <div className="relative w-full max-w-md bg-white/70 backdrop-blur-md rounded-3xl p-6 sm:p-8 shadow-xl shadow-teal-900/10 border border-white/80">
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-bold text-slate-900 text-base sm:text-lg">
                Weekly Habit Score
              </h3>
              <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-teal-400"></span>
                Today
              </div>
            </div>

            <div className="relative h-48 w-full flex flex-col justify-between pt-2">
              {[100, 80, 60, 40, 20, 0].map((val) => (
                <div key={val} className="w-full flex items-center gap-3">
                  <span className="text-[10px] font-medium text-slate-400 w-5 text-right">
                    {val}
                  </span>
                  <div className="flex-1 border-b border-slate-200/50"></div>
                </div>
              ))}

              <div className="absolute inset-0 pl-8 flex items-end justify-between pr-3 pb-4">
                {chartData.map((bar, idx) => (
                  <div key={idx} className="relative flex flex-col items-center h-full justify-end">
                    {bar.highlighted && (
                      <div className="absolute -top-2.5 w-3.5 h-3.5 rounded-full bg-teal-400 border-2 border-white shadow-sm flex items-center justify-center">
                        <div className="w-1 h-1 rounded-full bg-white"></div>
                      </div>
                    )}
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: bar.height }}
                      transition={{
                        duration: 0.8,
                        delay: 0.3 + idx * 0.08,
                        ease: "easeOut",
                      }}
                      className="w-5 sm:w-7 rounded-t-lg bg-gradient-to-t from-orange-400 via-teal-400 to-teal-300 shadow-sm"
                    ></motion.div>
                    <span className="absolute -bottom-5 text-[10px] font-semibold text-slate-500">
                      {bar.day}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="text-center mt-10 z-10">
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

        {/* Right Form Panel (Flipped: Full width on mobile, 50% on desktop) */}
        <div className="w-full md:w-1/2 p-8 sm:p-12 flex flex-col justify-between bg-white">
          <div className="my-auto py-8 max-w-sm w-full mx-auto">
            {/* Form Header */}
            <div className="text-center mb-8">
              <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight mb-2">
                Create an account
              </h2>
              <p className="text-xs text-slate-500">
                Start tracking your habits and measuring growth today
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
                  Username
                </label>
                <input
                  type="text"
                  placeholder="johndoe"
                  required
                  value={formData.username}
                  onChange={(e) =>
                    setFormData({ ...formData, username: e.target.value })
                  }
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-400 focus:border-transparent transition-all"
                />
              </div>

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
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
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
                Register
              </button>
            </form>

            <p className="text-center text-xs text-slate-500 mt-6">
              Already have an account?{" "}
              <Link
                to="/login"
                className="font-semibold text-teal-600 hover:text-teal-700 transition-colors"
              >
                Sign in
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

      </div>
    </motion.div>
  );
};

export default Register;