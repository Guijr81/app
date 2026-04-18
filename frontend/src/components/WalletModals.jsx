import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "./ui/dialog";
import {
  DollarSign,
  CreditCard,
  Building,
  QrCode,
  FileText,
  ArrowUpCircle,
} from "lucide-react";

const DEPOSIT_METHODS = [
  { id: "pix", label: "PIX", icon: QrCode },
  { id: "boleto", label: "Boleto", icon: FileText },
  { id: "credit_card", label: "Cartão", icon: CreditCard },
  { id: "bank_transfer", label: "Transferência", icon: Building },
];

// Format currency helper
const formatCurrency = (value) => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
};

// Deposit Modal Component
export const DepositModal = ({
  open,
  onOpenChange,
  depositMethod,
  onMethodChange,
  depositAmount,
  onAmountChange,
  onConfirm,
}) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#0A172A]/95 border border-[#48CAE4]/40 backdrop-blur-xl rounded-none max-w-md">
        <DialogHeader>
          <DialogTitle className="text-[#F8FAFC] font-['Chivo']">
            Depositar
          </DialogTitle>
          <DialogDescription className="text-[#94A3B8]">
            Escolha o método e o valor do depósito
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-4">
          <div>
            <Label className="text-[#94A3B8] text-sm">Método</Label>
            <div className="grid grid-cols-2 gap-2 mt-2">
              {DEPOSIT_METHODS.map((method) => (
                <button
                  key={method.id}
                  onClick={() => onMethodChange(method.id)}
                  className={`p-3 border flex items-center gap-2 transition-all ${
                    depositMethod === method.id
                      ? "border-[#48CAE4] bg-[#023E8A]/30 text-[#48CAE4]"
                      : "border-[#1E293B] text-[#94A3B8] hover:border-[#48CAE4]/50"
                  }`}
                >
                  <method.icon className="w-4 h-4" />
                  <span className="text-sm">{method.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <Label className="text-[#94A3B8] text-sm">Valor (R$)</Label>
            <Input
              type="number"
              value={depositAmount}
              onChange={(e) => onAmountChange(e.target.value)}
              placeholder="0.00"
              className="bg-[#050B14] border-[#1E293B] text-white focus:border-[#48CAE4] rounded-none mt-1"
            />
          </div>

          <Button
            onClick={onConfirm}
            className="w-full bg-[#10B981] hover:bg-[#059669] text-white rounded-none font-medium py-3"
          >
            <DollarSign className="w-4 h-4 mr-2" />
            Confirmar Depósito
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

// Withdraw Modal Component
export const WithdrawModal = ({
  open,
  onOpenChange,
  withdrawAmount,
  onAmountChange,
  onConfirm,
  balance,
}) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#0A172A]/95 border border-[#48CAE4]/40 backdrop-blur-xl rounded-none max-w-md">
        <DialogHeader>
          <DialogTitle className="text-[#F8FAFC] font-['Chivo']">
            Sacar
          </DialogTitle>
          <DialogDescription className="text-[#94A3B8]">
            Saques são realizados apenas via PIX
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-4">
          <div className="p-4 border border-[#1E293B] bg-[#050B14]">
            <div className="flex items-center gap-3">
              <QrCode className="w-8 h-8 text-[#48CAE4]" />
              <div>
                <p className="text-[#F8FAFC] font-medium">PIX</p>
                <p className="text-xs text-[#94A3B8]">
                  Transferência instantânea
                </p>
              </div>
            </div>
          </div>

          <div>
            <Label className="text-[#94A3B8] text-sm">Valor (R$)</Label>
            <Input
              type="number"
              value={withdrawAmount}
              onChange={(e) => onAmountChange(e.target.value)}
              placeholder="0.00"
              className="bg-[#050B14] border-[#1E293B] text-white focus:border-[#48CAE4] rounded-none mt-1"
            />
            <p className="text-xs text-[#94A3B8] mt-1">
              Saldo disponível: {formatCurrency(balance || 0)}
            </p>
          </div>

          <Button
            onClick={onConfirm}
            className="w-full bg-[#F43F5E] hover:bg-[#E11D48] text-white rounded-none font-medium py-3"
          >
            <ArrowUpCircle className="w-4 h-4 mr-2" />
            Confirmar Saque
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
