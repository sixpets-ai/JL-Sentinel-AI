# -*- coding: utf-8 -*-
# SANTI NEXUS - Motor de riesgo por simulacion cuantica (IBM Qiskit / Aer)
import sys, json, math
from qiskit import QuantumCircuit, transpile
from qiskit_aer import AerSimulator

def main():
    # Factores de riesgo 0..1 (densidad OSINT, alertas activas, historico de zona)
    if len(sys.argv) > 1:
        try:
            factors = [max(0.0, min(1.0, float(x))) for x in sys.argv[1].split(",")]
        except Exception:
            factors = [0.6, 0.4, 0.7]
    else:
        factors = [0.6, 0.4, 0.7]

    n = len(factors)
    qc = QuantumCircuit(n, n)
    # Codificar cada factor: angulo tal que P(|1>) = factor (amplitude encoding)
    for i, f in enumerate(factors):
        theta = 2.0 * math.asin(math.sqrt(f))
        qc.ry(theta, i)
    # Entrelazamiento ligero: correlacion entre factores adyacentes (controlled-RY)
    for i in range(n - 1):
        qc.cry(0.35, i, i + 1)
    qc.measure(range(n), range(n))

    sim = AerSimulator()
    shots = 2048
    result = sim.run(transpile(qc, sim), shots=shots).result()
    counts = result.get_counts()

    total_ones = 0
    for bitstring, c in counts.items():
        total_ones += bitstring.count("1") * c
    risk = total_ones / (shots * n)

    print(json.dumps({
        "risk": round(risk, 4),
        "percent": round(risk * 100, 1),
        "shots": shots,
        "qubits": n,
        "backend": "AerSimulator (Qiskit)",
        "factors": factors
    }))

if __name__ == "__main__":
    main()
