import { Outlet } from "react-router-dom";
import Header from "../components/Header";
import Footer from "../components/Footer";
import RegionalBar from "../components/RegionalBar";

function ServicesLayout() {
  return (
    <div className="min-h-screen bg-white">
      {/* Shared site navigation */}
      <Header />
      
      {/* Main Content Area 
          mt-[88px] accounts for the fixed header height 
      */}
      <main className="mt-[88px] min-h-[calc(100vh-88px)] animate-in fade-in duration-500">
        <RegionalBar />
        <Outlet />
      </main>

      <Footer />
    </div>
  );
}

export default ServicesLayout;
