# 11 — Deprovisioning & deletion (per provisioning mode)

Deleting an extension resource is a **two-step lifecycle**: *deprovision* (tear down the external thing) then
*delete the row*. The base `ResourceServiceBase<TResource,TSpec,TResult>` drives it; your job is to implement the
right seam for your mode and (optionally) guard/auto-delete. Get this wrong and you orphan cloud objects or leave
undeletable rows.

## Status FSM (the deprovision tail)
```
… Complete ──DeprovisionAsync──▶ DeprovisionInitiated ─▶ DeProvisioning ─▶ DeProvisioned ─▶ (optional hard-delete)
```
- **Updates are rejected** once a row is in `DeprovisionInitiated` / `DeProvisioning` / `DeProvisioned`.
- **`DeprovisionAsync` is idempotent** — calling it again while already deprovisioning is a no-op.

## Two seams you control
| Seam | Signature | Meaning |
|---|---|---|
| `ValidateCanDeprovisionAsync` | `public virtual Task ValidateCanDeprovisionAsync(TResource, CancellationToken)` | Throw to **block** deprovision (e.g. children still exist). Default: allow. |
| `AutoDeleteOnDeProvision` | `protected virtual bool AutoDeleteOnDeProvision(TResource? = null)` | When the row reaches `DeProvisioned`, **hard-delete it** (`true`) or **retain for audit** (`false`). |

## Per-mode deprovision path

### Agent-based (skill-mapped)
`DeprovisionAsync` → `ValidateCanDeprovisionAsync` → status `DeProvisioning` → the platform **notifies the
provisioning ticket** (`NotifyDeprovisionAsync`) → the agent runs your **deprovision skill** (tear down the CFN
stack / external system) → the skill's status callback patches `DeProvisioned`. Row **retained** by default
(`AutoDeleteOnDeProvision` defaults false) for audit. Provide a deprovision skill + mapping; otherwise there's
nothing to tear the resource down.

### Passthrough (single object, synchronous)
`DeprovisionAsync` → status `DeProvisioning` → your **`DeprovisionDirectAsync`** deletes the external object
synchronously → status `DeProvisioned` → `AutoDeleteOnDeProvision` (passthrough default **true**) hard-deletes the
row. So the row vanishes with the object.
```csharp
protected override async Task DeprovisionDirectAsync(ConfigMapRes e, CancellationToken ct) {
    var k8s = (await _clients.GetKubernetesClientAsync(e.Spec.ScopeIds, ct))!.Value.Client;
    await k8s.DeleteNamespacedConfigMapAsync(e.Name, e.Spec.Namespace, cancellationToken: ct);
}
// optional: override AutoDeleteOnDeProvision => true (this is already the passthrough default)
```

### Worker (multi-object, background)
`DeprovisionAsync` → status `DeprovisionInitiated` → the worker tick picks it up → **`DeleteSubResourcesAsync`**
deletes children in **reverse dependency order** (Ingress → Service → Deployment) → **`WaitForDeletionAsync`**
polls the cluster until all are gone → status `DeProvisioned`. Row **retained** by default. The worker also defers
a child whose parent is mid-deprovision (`ShouldWaitForParentCascadeAsync`).
```csharp
protected override async Task DeleteSubResourcesAsync(AppStack e, IServiceProvider scope, CancellationToken ct) {
    var k8s = (await scope.GetRequiredService<IScopeClientFactory>().GetKubernetesClientAsync(e.Spec.ScopeIds, ct))!.Value.Client;
    await k8s.DeleteNamespacedIngressAsync(e.Name, e.Spec.Namespace, cancellationToken: ct);
    await k8s.DeleteNamespacedServiceAsync(e.Name, e.Spec.Namespace, cancellationToken: ct);
    await k8s.DeleteNamespacedDeploymentAsync(e.Name, e.Spec.Namespace, cancellationToken: ct);
}
protected override async Task<bool> WaitForDeletionAsync(AppStack e, IServiceProvider scope, CancellationToken ct) {
    // return true once the cluster reports all sub-resources gone; the worker re-ticks until then
}
```

### No-provision (on-demand only)
No deprovision ticket. Deletion runs the CRUD `OnBeforeDeleteAsync` guard (block if dependents exist) then hard
-deletes the row directly. Anything created via an on-demand ticket is the ticket's responsibility to clean up.

## Edge cases to handle (and document in your resource)
- **Orphans:** if the external delete fails, the cloud object can outlive the row. `DeprovisionAsync` is
  idempotent — retrying is safe; surface failures (status `Failed` / a fault) rather than silently completing.
- **Cascade / children:** use `ValidateCanDeprovisionAsync` to block deletion of a parent while children exist, or
  delete children first. Worker children defer while the parent is deprovisioning.
- **Retain vs delete:** default to **retain** (audit) for agent/worker; **delete** for passthrough. Flip
  `AutoDeleteOnDeProvision` deliberately.
- **Stuck tickets:** the platform raises `DEPROVISION_TICKET_STOPPED` / `TICKET_TIMEOUT_EXCEEDED` faults when a
  deprovision ticket stalls — your skill should post terminal status.

Each `samples/*` README has a **Deprovision** section showing its exact path.
