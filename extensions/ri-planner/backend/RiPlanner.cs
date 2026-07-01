using Duplo.Ai.DataManagement.Interfaces;
using Duplo.Ai.DataManagement.Services;
using Duplo.Ai.Model.Attributes;
using Duplo.Ai.Model.Interfaces;
using Duplo.Ai.Model.Resource;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace Duplo.Extension.RiPlanner;

// ── Nested result item types ──────────────────────────────────────────────────

public class Ec2InstanceSummaryItem
{
    public string? Region { get; set; }
    public string? InstanceType { get; set; }
    public string? Platform { get; set; }
    public int Count { get; set; }
}

public class Ec2RiRecommendation
{
    public string? Region { get; set; }
    public string? InstanceType { get; set; }
    public string? Platform { get; set; }
    public int Count { get; set; }
    public string? Term { get; set; }
    public string? PaymentOption { get; set; }
    public double EstimatedSavingsPct { get; set; }
}

public class RdsInstanceSummaryItem
{
    public string? Region { get; set; }
    public string? DbInstanceClass { get; set; }
    public string? Engine { get; set; }
    public bool MultiAz { get; set; }
    public int Count { get; set; }
}

public class RdsRiRecommendation
{
    public string? Region { get; set; }
    public string? DbInstanceClass { get; set; }
    public string? Engine { get; set; }
    public bool MultiAz { get; set; }
    public int Count { get; set; }
    public string? Term { get; set; }
    public string? PaymentOption { get; set; }
    public double EstimatedSavingsPct { get; set; }
}

// ── Resource spec / result ────────────────────────────────────────────────────

/// <summary>User-supplied inputs. Credentials come via the selected scope (ScopeIds, inherited from BaseSpec).</summary>
public class RiPlannerSpec : BaseSpec
{
}

/// <summary>Outputs written back by the provisioning agent after scanning the AWS account.</summary>
public class RiPlannerResult : BaseResult
{
    public List<string>? ScannedRegions { get; set; }
    public string? ScannedAt { get; set; }
    public int TotalEc2InstanceCount { get; set; }
    public int TotalRdsInstanceCount { get; set; }
    public double TotalEstimatedMonthlySavings { get; set; }
    public List<Ec2InstanceSummaryItem>? Ec2InstanceSummary { get; set; }
    public List<Ec2RiRecommendation>? Ec2Recommendations { get; set; }
    public List<RdsInstanceSummaryItem>? RdsInstanceSummary { get; set; }
    public List<RdsRiRecommendation>? RdsRecommendations { get; set; }
}

// ── Entity / Hooks / Service ──────────────────────────────────────────────────

[BsonCollection("extension_riplanners")]
public class RiPlanner : ResourceBase<RiPlannerSpec, RiPlannerResult>
{
    public override string GetTicketOriginType() => "RiPlanner";
    public override string GetTicketOriginSubType() => "ri-planner";
}

public class RiPlannerHooks : DefaultEntityHooks<RiPlanner>
{
}

public class RiPlannerService : ResourceServiceBase<RiPlanner, RiPlannerSpec, RiPlannerResult>
{
    public RiPlannerService(
        IRepository<RiPlanner> repository,
        ILogger<RiPlannerService> logger,
        IServiceScopeFactory scopeFactory,
        IHttpContextAccessor httpContextAccessor)
        : base(repository, logger, scopeFactory, httpContextAccessor)
    {
    }
}
