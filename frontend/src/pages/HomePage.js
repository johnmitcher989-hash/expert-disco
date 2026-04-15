import TopNav from "@/components/TopNav";
import BannerSection from "@/components/BannerSection";
import QuickActions from "@/components/QuickActions";
import MarketTabs from "@/components/MarketTabs";

export default function HomePage() {
  return (
    <div data-testid="home-page" className="min-h-screen bg-white dark:bg-[#0B0F19] pb-20">
      <TopNav />
      <div className="max-w-4xl mx-auto space-y-6 pt-4">
        <BannerSection />
        <QuickActions />
        <MarketTabs />
      </div>
    </div>
  );
}
