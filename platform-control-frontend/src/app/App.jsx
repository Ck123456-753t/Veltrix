import { Navigate, Route, Routes } from 'react-router-dom';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import Dashboard from '../pages/Dashboard.jsx';
import Universities from '../pages/Universities.jsx';
import Applications from '../pages/Applications.jsx';
import Activity from '../pages/Activity.jsx';
import Operators from '../pages/Operators.jsx';
import Settings from '../pages/Settings.jsx';
import Login from '../pages/Login.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<DashboardLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="/universities" element={<Universities />} />
        <Route path="/applications" element={<Applications />} />
        <Route path="/activity" element={<Activity />} />
        <Route path="/operators" element={<Operators />} />
        <Route path="/settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
