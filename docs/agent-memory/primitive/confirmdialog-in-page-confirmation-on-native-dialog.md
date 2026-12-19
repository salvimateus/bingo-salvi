---
id: confirmdialog-in-page-confirmation-on-native-dialog
title: "ConfirmDialog: in-page confirmation on native dialog"
type: primitive
status: active
confidence: verified
anchors:
  - ref: sym:components/ui/ConfirmDialog.tsx#ConfirmDialog
    hash: aefde175
supersedes: []
author: agent
reviewed: false
created: 2026-12-19
updated: 2026-12-19
tags: []
---

Confirms a destructive action inside the page, because the spec forbids `window.confirm`.

Contract: props `{ open, title, description?, confirmLabel, cancelLabel? = "Cancelar", tone?: 'default' | 'danger', onConfirm, onCancel }`. The parent owns `open` and sets it to false in `onConfirm` and `onCancel`. Esc and a backdrop click call `onCancel`. `tone="danger"` puts the first focus on Cancel. On close the focus returns to the trigger. Consumers: `PlayerCard` (Nova cartela, Limpar marcações), `CallerPage` (Desfazer último, Novo jogo).
