import { useNavigate } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { APP_LOGO_PATH } from '@/constants/branding';

export default function HomePage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gradient-to-br from-navy-900 via-navy-800 to-navy-900 px-4 py-6 sm:px-6 sm:py-8">
      <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wNSI+PHBhdGggZD0iTTM2IDM0djItaDJWMzZoLTJ6bTAtNHYyaDJ2LTJoLTJ6bTAtNHYyaDJ2LTJoLTJ6bTAtNHYyaDJ2LTJoLTJ6bTAtNHYyaDJ2LTJoLTJ6Ii8+PC9nPjwvZz48L3N2Zz4=')] opacity-30"></div>
      
      <div className="relative mx-auto flex min-h-[calc(100vh-3rem)] w-full max-w-4xl items-center">
        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-red-600 to-red-700 px-4 py-5 sm:px-8 sm:py-6">
            <div className="flex items-center justify-center gap-4">
              <img 
                src={APP_LOGO_PATH}
                alt="Sandip University" 
                className="h-14 w-auto max-w-full object-contain rounded bg-white px-3 py-2 sm:h-16 sm:px-4"
              />
            </div>
          </div>

          {/* Content */}
          <div className="px-4 py-8 text-center sm:px-8 sm:py-12">
            <h1 className="mb-4 text-3xl font-bold text-navy-900 sm:text-4xl">
              Seating Arrangement System
            </h1>
            <p className="mx-auto mb-8 max-w-2xl text-base text-gray-600 sm:mb-12 sm:text-lg">
              Automated examination seating allocation with intelligent subject distribution and attendance management
            </p>

            <div className="flex flex-col items-center gap-6">
              <Button
                onClick={() => navigate('/upload')}
                className="flex w-full max-w-sm items-center justify-center gap-3 rounded-xl bg-navy-800 px-6 py-6 text-lg font-semibold text-white shadow-lg transition-all duration-300 hover:scale-[1.02] hover:bg-navy-700 hover:shadow-xl sm:px-12 sm:py-8 sm:text-2xl"
              >
                <FileText className="h-6 w-6 sm:h-8 sm:w-8" />
                START NOW
              </Button>

              <p className="max-w-md text-sm text-gray-500">
                Click to start the seating arrangement process for examinations
              </p>
            </div>
          </div>

          {/* Footer */}
          <div className="border-t border-gray-200 bg-gray-50 px-4 py-6 sm:px-8">
            <div className="grid grid-cols-1 gap-4 text-center sm:gap-6 md:grid-cols-3">
              <div>
                <div className="text-xl font-bold text-navy-800 sm:text-2xl">Smart Allocation</div>
                <div className="text-sm text-gray-600 mt-1">No same-subject adjacency</div>
              </div>
              <div>
                <div className="text-xl font-bold text-navy-800 sm:text-2xl">4-Column Grid</div>
                <div className="text-sm text-gray-600 mt-1">Optimized classroom layout</div>
              </div>
              <div>
                <div className="text-xl font-bold text-navy-800 sm:text-2xl">Auto Reports</div>
                <div className="text-sm text-gray-600 mt-1">Architecture & Attendance</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
