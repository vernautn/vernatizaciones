// Pruebas de lib/mensajes/no-entregado.ts (npm test).
import { strict as assert } from "node:assert";
import { test } from "node:test";
import { motivoNoEntregado } from "./no-entregado.ts";

test("no entregado: los códigos conocidos se explican", () => {
  assert.match(motivoNoEntregado([{ code: 131031, title: "Business Account locked" }]), /verificar el negocio/);
  assert.match(motivoNoEntregado([{ code: 131047 }]), /24 horas/);
});

test("no entregado: un código desconocido muestra lo que dijo Meta", () => {
  assert.equal(motivoNoEntregado([{ code: 1, title: "Algo" }]), "WhatsApp no lo entregó (código 1: Algo).");
  assert.equal(motivoNoEntregado([{ title: "Algo" }]), "WhatsApp no lo entregó (Algo).");
  assert.equal(motivoNoEntregado(undefined), "WhatsApp no lo entregó y no dijo por qué.");
  assert.ok(motivoNoEntregado([{ code: 2, title: "x".repeat(500) }]).length <= 300);
});
