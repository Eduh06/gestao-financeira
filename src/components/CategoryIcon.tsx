import {
  Briefcase,
  Car,
  Gamepad2,
  HeartPulse,
  Home,
  Laptop,
  Plane,
  PlusCircle,
  Repeat,
  Smartphone,
  Tag,
  Target,
  TrendingUp,
  Utensils,
} from 'lucide-react';

interface CategoryIconProps {
  category: string;
  className?: string;
}

export function CategoryIcon({ category, className = 'w-4 h-4' }: CategoryIconProps) {
  switch (category) {
    case 'moradia':
      return <Home className={className} />;
    case 'alimentacao':
      return <Utensils className={className} />;
    case 'transporte':
      return <Car className={className} />;
    case 'saude':
      return <HeartPulse className={className} />;
    case 'viagens':
      return <Plane className={className} />;
    case 'telefone':
      return <Smartphone className={className} />;
    case 'lazer':
      return <Gamepad2 className={className} />;
    case 'assinaturas':
      return <Repeat className={className} />;
    case 'salario':
      return <Briefcase className={className} />;
    case 'freelance':
      return <Laptop className={className} />;
    case 'dividendos':
      return <TrendingUp className={className} />;
    case 'metas':
      return <Target className={className} />;
    case 'outros_receita':
      return <PlusCircle className={className} />;
    default:
      return <Tag className={className} />;
  }
}
