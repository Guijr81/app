import { useI18n, LANGUAGES } from "../i18n/I18nContext";
import { Globe } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";

export const LanguageSelector = () => {
  const { lang, setLang } = useI18n();

  return (
    <Select value={lang} onValueChange={setLang}>
      <SelectTrigger
        data-testid="language-selector"
        className="w-[120px] h-9 bg-[#0A172A] border-[#1E293B] text-[#F8FAFC] focus:ring-[#48CAE4]"
      >
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-[#48CAE4]" />
          <SelectValue />
        </div>
      </SelectTrigger>
      <SelectContent className="bg-[#0A172A] border-[#1E293B] text-[#F8FAFC]">
        {LANGUAGES.map((l) => (
          <SelectItem
            key={l.code}
            value={l.code}
            data-testid={`language-option-${l.code}`}
          >
            <span className="mr-1.5">{l.flag}</span>
            {l.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};

export default LanguageSelector;
