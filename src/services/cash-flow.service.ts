/**
 * Cash Flow Service
 * Beklenen gelir ve planlanan gider: ekleme, kapatma, iptal. Finans sayfasındaki
 * Borç / Alacak kartları kullanır; kapanan kayıt deftere işlenir.
 */

import { createClient } from '@/lib/supabase/server';
import { INCOME_CODE_TO_CATEGORY } from '@/constants';

// ── Tipler ──────────────────────────────────────────────────────────────────

export type IncomeStatus  = 'BEKLEMEDE' | 'TAHSIL_EDILDI' | 'IPTAL_EDILDI';
export type ExpenseStatus = 'BEKLEMEDE' | 'ODENDI'        | 'IPTAL_EDILDI';
export type IncomeCategory = 'SPONSORLUK' | 'REKLAM' | 'TURNUVA' | 'DIGER';

export interface ExpectedIncome {
  id: string;
  title: string;
  amount: number;
  category: IncomeCategory;
  status: IncomeStatus;
  expected_date: string;
  notes: string | null;
  received_at: string | null;
  created_at: string;
}

export interface ExpectedExpense {
  id: string;
  title: string;
  amount: number;
  category: string;
  status: ExpenseStatus;
  due_date: string;
  notes: string | null;
  paid_at: string | null;
  created_at: string;
}

// ── Service ──────────────────────────────────────────────────────────────────

export const cashFlowService = {
  async createIncome(data: {
    title: string;
    amount: number;
    category: IncomeCategory;
    expected_date: string;
    notes?: string;
  }): Promise<{ error: string | null }> {
    const supabase = await createClient();
    const { error } = await supabase.from('expected_income').insert(data);
    return { error: error?.message ?? null };
  },

  async createExpense(data: {
    title: string;
    amount: number;
    category: string;
    due_date: string;
    notes?: string;
  }): Promise<{ error: string | null }> {
    const supabase = await createClient();
    const { error } = await supabase.from('expected_expense').insert(data);
    return { error: error?.message ?? null };
  },

  async markIncomeReceived(id: string): Promise<{ error: string | null }> {
    const supabase = await createClient();

    // 1. Kaydı çek
    const { data: income, error: fetchErr } = await supabase
      .from('expected_income')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchErr || !income) return { error: fetchErr?.message ?? 'Kayıt bulunamadı' };

    // 2. ExpectedIncome → TAHSIL_EDILDI
    const { error: updateErr } = await supabase
      .from('expected_income')
      .update({ status: 'TAHSIL_EDILDI', received_at: new Date().toISOString() })
      .eq('id', id);

    if (updateErr) return { error: updateErr.message };

    // 3. Ana transactions defterine INCOME satırı yaz
    const { error: txErr } = await supabase.from('transactions').insert({
      type: 'INCOME',
      category: INCOME_CODE_TO_CATEGORY[income.category] ?? income.category ?? 'Diğer',
      amount: income.amount,
      description: `[Tahmin → Tahsil] ${income.title}${income.notes ? ' · ' + income.notes : ''}`,
      transaction_date: new Date().toISOString().split('T')[0],
    });

    if (txErr) return { error: txErr.message };
    return { error: null };
  },

  async markExpensePaid(id: string): Promise<{ error: string | null }> {
    const supabase = await createClient();

    const { data: expense, error: fetchErr } = await supabase
      .from('expected_expense')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchErr || !expense) return { error: fetchErr?.message ?? 'Kayıt bulunamadı' };

    const { error: updateErr } = await supabase
      .from('expected_expense')
      .update({ status: 'ODENDI', paid_at: new Date().toISOString() })
      .eq('id', id);

    if (updateErr) return { error: updateErr.message };

    const { error: txErr } = await supabase.from('transactions').insert({
      type: 'EXPENSE',
      category: expense.category ?? 'Diğer',
      amount: expense.amount,
      description: `[Tahmin → Ödendi] ${expense.title}${expense.notes ? ' · ' + expense.notes : ''}`,
      transaction_date: new Date().toISOString().split('T')[0],
    });

    if (txErr) return { error: txErr.message };
    return { error: null };
  },

  async cancelIncome(id: string): Promise<{ error: string | null }> {
    const supabase = await createClient();
    const { error } = await supabase
      .from('expected_income')
      .update({ status: 'IPTAL_EDILDI' })
      .eq('id', id);
    return { error: error?.message ?? null };
  },

  async cancelExpense(id: string): Promise<{ error: string | null }> {
    const supabase = await createClient();
    const { error } = await supabase
      .from('expected_expense')
      .update({ status: 'IPTAL_EDILDI' })
      .eq('id', id);
    return { error: error?.message ?? null };
  },
};
