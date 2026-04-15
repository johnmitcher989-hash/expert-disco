export default function BannerSection() {
  return (
    <div data-testid="banner-section" className="grid grid-cols-1 md:grid-cols-2 gap-3 px-4">
      {/* Left Banner - Clevva Mobile */}
      <div className="relative rounded-2xl overflow-hidden max-h-[160px] md:max-h-[200px] group cursor-pointer">
        <img
          src="https://images.unsplash.com/photo-1644952354935-0bc0d25a9996?w=600&h=300&fit=crop"
          alt="Clevva Mobile"
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/75 to-transparent z-10" />
        <div className="absolute bottom-0 left-0 p-4 md:p-6 z-20">
          <p className="text-[10px] uppercase tracking-[0.15em] text-blue-300 font-medium mb-1">Clevva Wallet</p>
          <h3 className="text-white font-bold text-sm md:text-base leading-tight drop-shadow-md" style={{ fontFamily: 'Chivo, sans-serif' }}>
            Trade Anytime,<br />Anywhere
          </h3>
        </div>
      </div>

      {/* Right Banner - Clevva Vision */}
      <div className="relative rounded-2xl overflow-hidden max-h-[160px] md:max-h-[200px] group cursor-pointer">
        <img
          src="https://images.unsplash.com/photo-1775342989484-32de64ef79c9?w=600&h=300&fit=crop"
          alt="Clevva Future"
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/75 to-transparent z-10" />
        <div className="absolute bottom-0 left-0 p-4 md:p-6 z-20">
          <p className="text-[10px] uppercase tracking-[0.15em] text-blue-300 font-medium mb-1">Clevva Vision</p>
          <h3 className="text-white font-bold text-sm md:text-base leading-tight drop-shadow-md" style={{ fontFamily: 'Chivo, sans-serif' }}>
            Decentralized Future<br />Unlocking Global Value
          </h3>
        </div>
      </div>
    </div>
  );
}
