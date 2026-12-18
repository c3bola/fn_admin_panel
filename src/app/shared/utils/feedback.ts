import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom, Observable } from 'rxjs';
import Swal from 'sweetalert2';

const DIALOG = {
  background: '#130d24', color: '#ffffff', confirmButtonColor: '#9333ea', cancelButtonColor: '#374151', cancelButtonText: 'Cancelar',
  customClass: { popup: 'border border-gray-800 rounded-xl shadow-2xl' },
};

const toastMixin = Swal.mixin({ ...DIALOG, toast: true, position: 'top-end', showConfirmButton: false, timer: 3500, timerProgressBar: true });

export function toast(icon: 'success' | 'error' | 'warning' | 'info', title: string): void {
  // `titleText` não interpreta HTML: a mensagem pode trazer o nome de um grupo ou membro.
  void toastMixin.fire({ icon, titleText: title });
}

/** A API escreve as mensagens 4xx para o administrador; nos demais erros, um texto genérico. */
export function errorMessage(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) return 'Ocorreu um erro inesperado.';
  if (error.status === 0) return 'Sem conexão com a API.';
  const message = error.error?.message;
  return typeof message === 'string' && message ? message : 'A API não conseguiu concluir a operação.';
}

/**
 * Executa uma chamada e avisa o resultado. Devolve `undefined` apenas quando falha:
 * respostas sem corpo (204) chegam como `null`.
 */
export async function request<T>(source: Observable<T>, success?: string): Promise<T | undefined> {
  try {
    const result = await firstValueFrom(source);
    if (success) toast('success', success);
    return result;
  } catch (error) {
    toast('error', errorMessage(error));
    return undefined;
  }
}

export async function confirmAction(title: string, text: string, confirmButtonText: string, danger = true): Promise<boolean> {
  const result = await Swal.fire({
    ...DIALOG, titleText: title, text, confirmButtonText, showCancelButton: true, icon: danger ? 'warning' : 'question',
    confirmButtonColor: danger ? '#ef4444' : DIALOG.confirmButtonColor,
  });
  return result.isConfirmed;
}

/** Pede um texto curto. Devolve `null` se a pessoa cancelar. */
export async function promptText(title: string, options: { label?: string; value?: string; placeholder?: string; confirm?: string; required?: boolean; maxLength?: number } = {}): Promise<string | null> {
  const result = await Swal.fire({
    ...DIALOG, titleText: title, input: 'text', inputLabel: options.label, inputValue: options.value ?? '', inputPlaceholder: options.placeholder,
    inputAttributes: { maxlength: String(options.maxLength ?? 255) }, showCancelButton: true, confirmButtonText: options.confirm ?? 'Salvar',
    inputValidator: (value) => (options.required ?? true) && !value.trim() ? 'Preencha este campo.' : null,
  });
  return result.isConfirmed ? String(result.value ?? '').trim() : null;
}
