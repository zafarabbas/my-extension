using Duplo.Ai.DataManagement.Controllers.User.Resource;
using Duplo.Ai.Model.Interfaces;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;

namespace Duplo.Extension.RiPlanner;

[ApiController]
[Route("v1/aiservicedesk/user/data/workspaces/{workspaceId}/environment/extensions/ri-planners")]
public class RiPlannersController : ResourcesController<RiPlanner, RiPlannerSpec, RiPlannerResult>
{
    public RiPlannersController(IEntityService<RiPlanner> service, ILogger<RiPlannersController> logger)
        : base(service, logger)
    {
    }
}
