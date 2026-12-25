-- Zyron Storefront — Phase 1 structure build (run via MCP execute_luau, Edit mode)
-- Ground truth from inspect (0005-0011): Baseplate top at y=0 (2048x16x2048 @ y=-8),
-- SpawnLocation at (0, 0.5, 0) facing -Z. Store is centered at z=-18, front toward spawn.
local Workspace = game:GetService("Workspace")

local old = Workspace:FindFirstChild("ZyronStore")
if old then
	old:Destroy()
end

local store = Instance.new("Model")
store.Name = "ZyronStore"
store.Parent = Workspace

local function part(name, size, pos, rgb, material, collide)
	local p = Instance.new("Part")
	p.Name = name
	p.Size = size
	p.CFrame = CFrame.new(pos)
	p.Color = Color3.fromRGB(rgb[1], rgb[2], rgb[3])
	p.Material = material or Enum.Material.SmoothPlastic
	p.Anchored = true
	p.CanCollide = collide ~= false
	p.Parent = store
	return p
end

local cz = -18
local wood = Enum.Material.Wood
local woodPlanks = Enum.Material.WoodPlanks
local darkWood = { 92, 62, 36 }
local midWood = { 122, 82, 52 }

-- Deck and walls
part("Deck", Vector3.new(20, 1, 16), Vector3.new(0, 0.5, cz), { 146, 106, 67 }, woodPlanks)
part("BackWall", Vector3.new(16, 8, 1), Vector3.new(0, 5, cz - 6), midWood, wood)
part("LeftWall", Vector3.new(1, 8, 12), Vector3.new(-8, 5, cz), midWood, wood)
part("RightWall", Vector3.new(1, 8, 12), Vector3.new(8, 5, cz), midWood, wood)

-- Corner posts and front posts
for _, sx in ipairs({ -8, 8 }) do
	for _, dz in ipairs({ -6, 6 }) do
		part("Post", Vector3.new(1, 9, 1), Vector3.new(sx, 5.5, cz + dz), darkWood, wood)
	end
end
part("FrontPostL", Vector3.new(0.8, 6.5, 0.8), Vector3.new(-7.5, 4.25, cz + 7.4), darkWood, wood)
part("FrontPostR", Vector3.new(0.8, 6.5, 0.8), Vector3.new(7.5, 4.25, cz + 7.4), darkWood, wood)

-- Counter (top surface at y=4, z=cz+5 — the crystal display spot for Phase 2)
part("Counter", Vector3.new(12, 2.5, 2), Vector3.new(0, 2.25, cz + 5), { 160, 110, 64 }, woodPlanks)
part("CounterTop", Vector3.new(13, 0.5, 3), Vector3.new(0, 3.75, cz + 5), { 90, 60, 35 }, wood)

-- Slanted roof (front edge lower)
local roof = part("Roof", Vector3.new(19, 0.8, 18), Vector3.new(0, 10.2, cz), { 176, 52, 52 }, Enum.Material.Slate)
roof.CFrame = CFrame.new(Vector3.new(0, 10.2, cz)) * CFrame.Angles(math.rad(10), 0, 0)

-- Striped awning over the counter front
for i = 1, 6 do
	local x = -6.65 + (i - 1) * 2.66
	local rgb = (i % 2 == 1) and { 198, 64, 54 } or { 245, 240, 225 }
	local stripe = part("AwningStripe", Vector3.new(2.66, 0.25, 4.5), Vector3.new(x, 7.4, cz + 7.2), rgb, Enum.Material.Fabric)
	stripe.CFrame = CFrame.new(Vector3.new(x, 7.4, cz + 7.2)) * CFrame.Angles(math.rad(22), 0, 0)
end

-- Sign board; SurfaceGui on the Back face (+Z world, facing spawn)
local sign = part("SignBoard", Vector3.new(11, 3, 0.6), Vector3.new(0, 8.6, cz + 6.4), { 43, 31, 22 }, wood)
local gui = Instance.new("SurfaceGui")
gui.Name = "SignGui"
gui.Face = Enum.NormalId.Back
gui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
gui.PixelsPerStud = 50
gui.Parent = sign
local label = Instance.new("TextLabel")
label.Name = "SignText"
label.Size = UDim2.fromScale(1, 1)
label.BackgroundTransparency = 1
label.Font = Enum.Font.GothamBlack
label.Text = "ZYRON STORE"
label.TextColor3 = Color3.fromRGB(255, 196, 64)
label.TextScaled = true
label.Parent = gui

-- Carpet in front of the counter (on the deck)
part("Carpet", Vector3.new(9, 0.12, 1.6), Vector3.new(0, 1.06, cz + 6.8), { 106, 62, 180 }, Enum.Material.Fabric, false)

-- Crates flanking the counter
local crateL = part("CrateL", Vector3.new(2.4, 2.4, 2.4), Vector3.new(-6.8, 2.2, cz + 5), { 170, 128, 84 }, woodPlanks)
crateL.CFrame = CFrame.new(crateL.Position) * CFrame.Angles(0, math.rad(18), 0)
local crateR = part("CrateR", Vector3.new(2.4, 2.4, 2.4), Vector3.new(6.8, 2.2, cz + 5), { 170, 128, 84 }, woodPlanks)
crateR.CFrame = CFrame.new(crateR.Position) * CFrame.Angles(0, math.rad(-14), 0)

-- Lanterns on the front posts
for _, sx in ipairs({ -7.5, 7.5 }) do
	local lamp = part("Lantern", Vector3.new(0.9, 1.2, 0.9), Vector3.new(sx, 6.9, cz + 7.4), { 255, 190, 90 }, Enum.Material.Neon, false)
	local light = Instance.new("PointLight")
	light.Color = Color3.fromRGB(255, 190, 90)
	light.Range = 20
	light.Brightness = 1.6
	light.Parent = lamp
end

print("ZyronStore built:", #store:GetDescendants(), "descendants; counter top y=4 at z =", cz + 5)
