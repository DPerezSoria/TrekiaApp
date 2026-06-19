export const styles = {
  app: "min-h-screen bg-[#171717] text-[#F8F5F0]",

  header:
    "h-20 border-b border-white/10 bg-[#171717]/95 backdrop-blur flex items-center justify-between px-6",

  redButton:
    "bg-[#B12A16] text-white font-bold hover:bg-[#D8361B] transition",

  darkButton:
    "bg-[#2A2A2A] text-white font-bold hover:bg-[#333333] transition",

  lightButton:
    "bg-[#F8F5F0] text-[#171717] font-bold hover:bg-white transition",

  panel:
    "bg-[#202020] border border-white/10 rounded-3xl p-6 shadow-2xl",

  input:
    "flex-1 p-4 rounded-xl bg-[#F8F5F0] text-[#171717] placeholder-neutral-500 outline-none",

  userBubble:
    "p-4 rounded-2xl prose prose-invert max-w-none bg-[#B12A16] ml-8 text-white",

  assistantBubble:
    "p-4 rounded-2xl prose prose-invert max-w-none bg-[#2A2A2A] mr-8 text-[#F8F5F0]",

  card:
    "bg-[#2A2A2A] p-4 rounded-2xl border border-white/5",

  itemCard:
    "bg-[#171717] border border-white/10 rounded-2xl p-4 hover:border-[#D8361B]/40 transition-all hover:-translate-y-0.5",

  attractionCard:
    "bg-[#171717] border border-white/10 rounded-3xl p-4 hover:border-[#D8361B]/40 transition-all hover:-translate-y-0.5",

  destinationCard:
    "bg-[#171717] border border-white/10 rounded-2xl p-4 hover:border-[#D8361B]/30 transition",

  modal:
    "fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex",

  modalPanel:
    "w-80 h-full bg-[#202020] border-r border-white/10 p-5",

  mapPlaceholder:
    "h-[420px] overflow-hidden rounded-3xl bg-[#171717] border border-white/10",

  mapCard:
    "h-[420px] rounded-3xl overflow-hidden border border-white/10 bg-[#171717]",

  mapContainer:
    "w-full h-full rounded-3xl overflow-hidden",

  sectionTitle:
    "text-xs tracking-[0.25em] text-[#D8361B] font-bold uppercase",

  dayCard:
    "bg-[#111111] p-5 rounded-3xl border border-white/10",

  droppable:
    "rounded-2xl p-3 min-h-[180px] bg-[#171717] border border-dashed border-white/10 hover:border-[#D8361B]/40 transition",

  periodColumn:
    "bg-[#171717] border border-dashed border-white/10 rounded-2xl p-3 min-h-[180px] hover:border-[#D8361B]/40 transition",

  infoCard:
    "bg-[#1A1A1A] rounded-2xl p-4 border border-white/10",

  chatPanel:
    "bg-[#202020] border border-white/10 rounded-3xl p-5 shadow-2xl h-[calc(100vh-7rem)] flex flex-col",

  itineraryPanel:
    "bg-[#202020] border border-white/10 rounded-3xl p-6 shadow-2xl h-[calc(100vh-7rem)] overflow-y-auto",

  attractionsGrid:
    "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4",

  tripSummaryGrid:
    "grid grid-cols-2 lg:grid-cols-4 gap-3 my-6",

  workspaceTabs:
    "grid grid-cols-3 gap-2 p-1 bg-[#171717] border border-white/10 rounded-3xl",

  logoContainer:
    "flex items-center gap-4",

  avatar:
    "w-10 h-10 rounded-full object-cover bg-neutral-800",

  avatarFallback:
    "w-10 h-10 rounded-full bg-[#B12A16] flex items-center justify-center text-sm font-bold",

  tripSidebarButton:
    "w-full p-3 rounded-xl mb-5 bg-[#B12A16] text-white font-bold hover:bg-[#D8361B] transition",

  dragHandle:
    "text-neutral-500 cursor-grab active:cursor-grabbing text-lg p-1 hover:text-white transition",

  emptyState:
    "text-sm text-neutral-500",

  loadingBubble:
    "bg-[#2A2A2A] p-4 rounded-2xl mr-8 text-neutral-300",
};
