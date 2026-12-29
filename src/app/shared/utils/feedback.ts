import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom, Observable } from 'rxjs';
import type SweetAlert2 from 'sweetalert2';

const DIALOG = {
  background: '#130d24', color: '#ffffff', confirmButtonColor: '#9333ea', cancelButtonColor: '#374151', cancelButtonText: 'Cancelar',
  customClass: { popup: 'border border-gray-800 rounded-xl shadow-2xl' },
};

let swalModule: Promise<typeof SweetAlert2> | undefined;
let toastInstance: Promise<typeof SweetAlert2> | undefined;

/**
 * Carrega o entrypoint ESM do SweetAlert2 sob demanda: o campo `browser` do pacote aponta para
 * o bundle UMD (CommonJS), o que gera bailout de otimização e puxaria a biblioteca para o bundle inicial.
 */
function loadSwal(): Promise<typeof SweetAlert2> {
  swalModule ??= import('sweetalert2/dist/sweetalert2.esm.all.js').then((module) => module.default);
  return swalModule;
}

function loadToast(): Promise<typeof SweetAlert2> {
  toastInstance ??= loadSwal().then((Swal) => Swal.mixin({
    ...DIALOG, toast: true, position: 'top-end', showConfirmButton: false, timer: 3500, timerProgressBar: true,
  }));
  return toastInstance;
}

export function toast(icon: 'success' | 'error' | 'warning' | 'info', title: string): void {
  // `titleText` não interpreta HTML: a mensagem pode trazer o nome de um grupo ou membro.
  void loadToast().then((toastMixin) => toastMixin.fire({ icon, titleText: title }));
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
  const Swal = await loadSwal();
  const result = await Swal.fire({
    ...DIALOG, titleText: title, text, confirmButtonText, showCancelButton: true, icon: danger ? 'warning' : 'question',
    confirmButtonColor: danger ? '#ef4444' : DIALOG.confirmButtonColor,
  });
  return result.isConfirmed;
}

/** Para o que altera muitos itens de uma vez: explica a mudança e depois pergunta de novo, com a quantidade e o foco em cancelar. */
export async function confirmTwice(title: string, text: string, count: number, confirmButtonText: string): Promise<boolean> {
  if (!(await confirmAction(title, text, 'Continuar', false))) return false;
  const Swal = await loadSwal();
  const items = count === 1 ? '1 item' : `${count.toLocaleString('pt-BR')} itens`;
  const result = await Swal.fire({
    ...DIALOG, titleText: 'Realmente tem certeza?', text: `Isso irá alterar ${items}.`, icon: 'warning', showCancelButton: true, focusCancel: true, reverseButtons: true,
    confirmButtonText: `${confirmButtonText} ${items}`, confirmButtonColor: '#ef4444',
  });
  return result.isConfirmed;
}

/** Pede um texto curto. Devolve `null` se a pessoa cancelar. */
export async function promptText(title: string, options: { label?: string; value?: string; placeholder?: string; confirm?: string; required?: boolean; maxLength?: number } = {}): Promise<string | null> {
  const Swal = await loadSwal();
  const result = await Swal.fire({
    ...DIALOG, titleText: title, input: 'text', inputLabel: options.label, inputValue: options.value ?? '', inputPlaceholder: options.placeholder,
    inputAttributes: { maxlength: String(options.maxLength ?? 255) }, showCancelButton: true, confirmButtonText: options.confirm ?? 'Salvar',
    inputValidator: (value) => (options.required ?? true) && !value.trim() ? 'Preencha este campo.' : null,
  });
  return result.isConfirmed ? String(result.value ?? '').trim() : null;
}
