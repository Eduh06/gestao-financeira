import { CategoryOption } from '../types/finance';

export const EXPENSE_CATEGORIES: CategoryOption[] = [
  { id: 'moradia', label: 'Moradia/Contas', icon: 'Home', type: 'expense' },
  { id: 'alimentacao', label: 'Alimentação', icon: 'Utensils', type: 'expense' },
  { id: 'transporte', label: 'Transporte', icon: 'Car', type: 'expense' },
  { id: 'saude', label: 'Saúde/Remédios', icon: 'HeartPulse', type: 'expense' },
  { id: 'viagens', label: 'Viagens', icon: 'Plane', type: 'expense' },
  { id: 'telefone', label: 'Internet/Tel', icon: 'Smartphone', type: 'expense' },
  { id: 'lazer', label: 'Lazer', icon: 'Gamepad2', type: 'expense' },
  { id: 'assinaturas', label: 'Assinaturas', icon: 'Repeat', type: 'expense' },
  { id: 'outros_despesa', label: 'Outros', icon: 'Tag', type: 'expense' },
];

export const INCOME_CATEGORIES: CategoryOption[] = [
  { id: 'salario', label: 'Salário', icon: 'Briefcase', type: 'income' },
  { id: 'freelance', label: 'Extra/Freela', icon: 'Laptop', type: 'income' },
  { id: 'dividendos', label: 'Dividendos', icon: 'TrendingUp', type: 'income' },
  { id: 'outros_receita', label: 'Outros', icon: 'PlusCircle', type: 'income' },
];

export const GOAL_ICONS = ['🛡️', '✈️', '🏠', '🚗', '🎓', '💻', '💍', '🏖️', '🎯', '💰'];

export const DEFAULT_CDI_ANNUAL = 14.15; // Fallback conservador quando API do BCB estiver indisponível

export const DEMO_USER_ID = 'local-user-001';
