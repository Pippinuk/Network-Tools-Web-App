
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HashRouter, Routes, Route } from "react-router-dom";
import Home from "./pages/Home";
import Index from "./pages/Index";
import VossVrrp from "./pages/VossVrrp";
import VossFlexUni from "./pages/VossFlexUni";
import PanosPolicy from "./pages/PanosPolicy";
import PanosInterfaces from "./pages/PanosInterfaces";
import Throughput from "./pages/Throughput";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <HashRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/subnet" element={<Index />} />
          <Route path="/voss" element={<VossVrrp />} />
          <Route path="/voss-flex-uni" element={<VossFlexUni />} />
          <Route path="/panos" element={<PanosPolicy />} />
          <Route path="/panos-interfaces" element={<PanosInterfaces />} />
          <Route path="/throughput" element={<Throughput />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </HashRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
