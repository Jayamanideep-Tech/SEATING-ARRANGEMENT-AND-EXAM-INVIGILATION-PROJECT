import { BrowserRouter as Router, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import ArchitecturePage from "@/pages/ArchitecturePage";
import ExamInvigilationPage from "@/pages/ExamInvigilationPage";
import UploadPage from "@/pages/UploadPage";
import HomePage from "@/pages/HomePage";

export default function App() {
  return (
    <Router>
      <Toaster position="top-right" richColors />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/portal" element={<HomePage />} />
        <Route path="/upload" element={<UploadPage />} />
        <Route path="/architecture" element={<ArchitecturePage />} />
        <Route path="/exam-invigilation" element={<ExamInvigilationPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}
