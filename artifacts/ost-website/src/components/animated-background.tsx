export default function AnimatedBackground() {
  return (
    <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
      {/* Deep dark base */}
      <div className="absolute inset-0 bg-background" />

      {/* Orb 1 — pink */}
      <div
        className="animated-bg-orb absolute -top-32 -left-32 w-[600px] h-[600px] rounded-full opacity-20"
        style={{
          background: "radial-gradient(circle, hsl(328 100% 54%) 0%, transparent 70%)",
          filter: "blur(60px)",
        }}
      />

      {/* Orb 2 — deep purple */}
      <div
        className="animated-bg-orb-2 absolute top-1/3 right-0 w-[500px] h-[500px] rounded-full opacity-15"
        style={{
          background: "radial-gradient(circle, hsl(260 80% 50%) 0%, transparent 70%)",
          filter: "blur(80px)",
        }}
      />

      {/* Orb 3 — dark teal */}
      <div
        className="animated-bg-orb absolute bottom-0 left-1/3 w-[400px] h-[400px] rounded-full opacity-10"
        style={{
          background: "radial-gradient(circle, hsl(190 80% 40%) 0%, transparent 70%)",
          filter: "blur(70px)",
          animationDelay: "-6s",
        }}
      />

      {/* Subtle grain overlay */}
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='1'/%3E%3C/svg%3E")`,
        }}
      />
    </div>
  );
}
