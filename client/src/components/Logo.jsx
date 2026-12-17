import PapayaLogo from "../images/papaya.svg";

export function Logo({ light = false }) {
  return (
    <span className="flex items-center gap-2 font-extrabold tracking-tight">
      <img src={PapayaLogo} alt="" className="h-8 w-auto" />
      <span className={light ? "text-white" : "text-slate-900"}>
        Banco <span className="text-papaya-500">Papaya</span>
      </span>
    </span>
  );
}
