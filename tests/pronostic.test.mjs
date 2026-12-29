import assert from "node:assert/strict";
import test from "node:test";

const { pronostiquer, COUPS_CRITIQUES } = await import("../pronostic.js");

test("le pronostic compte les coups des deux cotes", () => {
  const p = pronostiquer({ pv: 300, force: 5, armure: 100 }, [
    { hp: 19, atk: 5, armor: 100 },
  ]);
  assert.deepEqual(p, {
    coupsEncaissables: 60,
    coupsAPorter: 4,
    critique: false,
  });
});

test("tout le groupe frappe, les morts ne comptent pas", () => {
  const p = pronostiquer({ pv: 36, force: 10, armure: 100 }, [
    { hp: 0, atk: 50 },
    { hp: 8, atk: 6 },
    { hp: 8, atk: 6 },
  ]);
  assert.equal(p.coupsEncaissables, 3);
  assert.equal(p.coupsAPorter, 1);
  assert.equal(p.critique, COUPS_CRITIQUES >= 3);
});

test("l'armure reduit les degats, les rafales les multiplient", () => {
  const sansArmure = pronostiquer({ pv: 100, force: 10, armure: 100 }, [
    { hp: 10, atk: 10 },
  ]);
  const avecArmure = pronostiquer({ pv: 100, force: 10, armure: 200 }, [
    { hp: 10, atk: 10 },
  ]);
  const rafale = pronostiquer({ pv: 100, force: 10, armure: 100 }, [
    { hp: 10, atk: 10, attacksPerTurn: 2 },
  ]);
  assert.equal(sansArmure.coupsEncaissables, 10);
  assert.equal(avecArmure.coupsEncaissables, 20);
  assert.equal(rafale.coupsEncaissables, 5);
});

test("pas de combat, pas de pronostic", () => {
  assert.equal(pronostiquer({ pv: 100, force: 5 }, []), null);
  assert.equal(pronostiquer({ pv: 0, force: 5 }, [{ hp: 5, atk: 1 }]), null);
  assert.equal(pronostiquer({ pv: 10, force: 5 }, [{ hp: 0, atk: 1 }]), null);
});
