import { CadBlueprint } from '../types';

export const CUSTOMER_CAD_BLUEPRINT: CadBlueprint = {
  "schema": "aura-2d-cad-v1",
  "projectName": "AURA Smart Villa",
  "units": "meters",
  "gridSizeMeters": 0.25,
  "layers": [
    {
      "id": "floor-1",
      "name": "1st Floor",
      "kind": "floor",
      "elevationMeters": 3
    },
    {
      "id": "layer-roof-1798128129037-23n",
      "name": "Roof 1",
      "kind": "roof",
      "elevationMeters": 5.7,
      "parentFloorId": "floor-1",
      "roofOrder": 1
    },
    {
      "id": "layer-floor-1798091915632",
      "name": "2nd Floor",
      "kind": "floor",
      "elevationMeters": 6
    },
    {
      "id": "layer-roof-1798115183375-45c",
      "name": "Roof 2",
      "kind": "roof",
      "elevationMeters": 10.2,
      "parentFloorId": "layer-floor-1798091915632",
      "roofOrder": 1
    },
    {
      "id": "layer-roof-1798115483992-hy3",
      "name": "Roof 2",
      "kind": "roof",
      "elevationMeters": 10.2,
      "parentFloorId": "layer-floor-1798091915632",
      "roofOrder": 2
    },
    {
      "id": "layer-roof-1798116027199-mst",
      "name": "Roof 3",
      "kind": "roof",
      "elevationMeters": 11.7,
      "parentFloorId": "layer-floor-1798091915632",
      "roofOrder": 3
    }
  ],
  "walls": [
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": -5.5,
      "y1": -2.5,
      "x2": -5.5,
      "y2": -8,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798091940358-0-uor8"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": -5.5,
      "y1": -8,
      "x2": -1.5,
      "y2": -8,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798091940358-1-uor8"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": -1.5,
      "y1": -8,
      "x2": -1.5,
      "y2": -6.5,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798091940358-2-uor8"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": -1.5,
      "y1": -6.5,
      "x2": -0.5,
      "y2": -6.5,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798091940358-3-uor8"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": -0.5,
      "y1": -6.5,
      "x2": -0.5,
      "y2": -2,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798091940358-4-uor8"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": -0.5,
      "y1": -2,
      "x2": -0.25,
      "y2": -2,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798091940358-5-uor8"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": -0.25,
      "y1": -2,
      "x2": -0.25,
      "y2": -0.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798091940358-6-uor8"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": -0.25,
      "y1": -0.75,
      "x2": 0.75,
      "y2": -0.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798091940358-7-uor8"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": 0.75,
      "y1": -0.75,
      "x2": 0.75,
      "y2": 0.25,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798091940358-8-uor8"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": 0.75,
      "y1": 0.25,
      "x2": -0.75,
      "y2": 0.25,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798091940358-9-uor8"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": -0.75,
      "y1": 0.25,
      "x2": -0.75,
      "y2": 4.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798091940358-10-uor8"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": 0.75,
      "y1": -8,
      "x2": 0.75,
      "y2": -6,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798091940358-18-uor8"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": 0.75,
      "y1": -6,
      "x2": -0.5,
      "y2": -6,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798091940358-19-uor8"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": -4.25,
      "y1": 2.75,
      "x2": -4.25,
      "y2": -2,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798091940358-20-uor8"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": -4.25,
      "y1": -2,
      "x2": -5.5,
      "y2": -2,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798091940358-21-uor8"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": -5.5,
      "y1": -2,
      "x2": -5.5,
      "y2": -2.5,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798091940358-22-uor8"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": 0.75,
      "y1": -6,
      "x2": 3,
      "y2": -6,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798095331627-9ghm"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": 0.25,
      "y1": 4.75,
      "x2": 4,
      "y2": 4.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798095340779-wbhx"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": 0.75,
      "y1": 0.25,
      "x2": 3,
      "y2": 0.25,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798095344651-hdo8"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": -0.25,
      "y1": -2,
      "x2": 3,
      "y2": -2,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798095347140-b4kq"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": 1.75,
      "y1": -8,
      "x2": 4,
      "y2": -8,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798095350965-0jd0"
    },
    {
      "layerId": "floor-1",
      "kind": "wall",
      "x1": 2,
      "y1": 0.25,
      "x2": 0,
      "y2": 0.25,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798095955332-0t2c"
    },
    {
      "layerId": "floor-1",
      "kind": "wall",
      "x1": 0,
      "y1": 0.25,
      "x2": -0.75,
      "y2": 1,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798095958746-34dm"
    },
    {
      "layerId": "floor-1",
      "kind": "wall",
      "x1": -0.75,
      "y1": 1,
      "x2": -0.75,
      "y2": 2.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798095959851-reuu"
    },
    {
      "layerId": "floor-1",
      "kind": "wall",
      "x1": 0,
      "y1": 0.25,
      "x2": 0,
      "y2": -6,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798095966115-u1gz"
    },
    {
      "layerId": "floor-1",
      "kind": "wall",
      "x1": -4.25,
      "y1": 2.75,
      "x2": -4.25,
      "y2": -6,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798095997660-80ej"
    },
    {
      "layerId": "floor-1",
      "kind": "wall",
      "x1": -4.25,
      "y1": 2.75,
      "x2": -0.75,
      "y2": 2.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798096002812-xum6"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": 4,
      "y1": 4.75,
      "x2": 5,
      "y2": 4.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798096417411-si4d"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": 5,
      "y1": 4.75,
      "x2": 5,
      "y2": -8,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798096419117-50pj"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": 5,
      "y1": -8,
      "x2": 4,
      "y2": -8,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798096420068-d94g"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": 4,
      "y1": -6,
      "x2": 5,
      "y2": -6,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798096443893-fsxt"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": 4,
      "y1": -2,
      "x2": 5,
      "y2": -2,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798096447660-vmb6"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": 4,
      "y1": 0.25,
      "x2": 5,
      "y2": 0.25,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798096450580-bv3n"
    },
    {
      "layerId": "floor-1",
      "kind": "wall",
      "x1": -4.25,
      "y1": -8,
      "x2": -4.25,
      "y2": -6,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798096729469-gl7s"
    },
    {
      "layerId": "floor-1",
      "kind": "wall",
      "x1": -4.25,
      "y1": -8,
      "x2": -4.25,
      "y2": -9,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798096787932-m1ro"
    },
    {
      "layerId": "floor-1",
      "kind": "wall",
      "x1": 6,
      "y1": -9,
      "x2": 6,
      "y2": -8,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798096802180-pjs6"
    },
    {
      "layerId": "floor-1",
      "kind": "wall",
      "x1": -4.25,
      "y1": -9,
      "x2": -4.25,
      "y2": -9.5,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798096840844-af61"
    },
    {
      "layerId": "floor-1",
      "kind": "wall",
      "x1": 6,
      "y1": -9,
      "x2": 6,
      "y2": -9.5,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798096845909-gu3a"
    },
    {
      "layerId": "floor-1",
      "kind": "wall",
      "x1": 0,
      "y1": -5,
      "x2": 3,
      "y2": -5,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798097260740-bg25"
    },
    {
      "layerId": "floor-1",
      "kind": "wall",
      "x1": 0,
      "y1": -6,
      "x2": 0,
      "y2": -7,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798097329380-hfk3"
    },
    {
      "layerId": "floor-1",
      "kind": "wall",
      "x1": 3.75,
      "y1": -8,
      "x2": 3.75,
      "y2": 2.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798097598268-iind"
    },
    {
      "layerId": "floor-1",
      "kind": "wall",
      "x1": -0.75,
      "y1": 2.75,
      "x2": 3.75,
      "y2": 2.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798097625955-2m1l"
    },
    {
      "layerId": "floor-1",
      "kind": "wall",
      "x1": 2,
      "y1": 0.25,
      "x2": 3.75,
      "y2": 0.25,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798097630069-5jiv"
    },
    {
      "layerId": "floor-1",
      "kind": "wall",
      "x1": 3,
      "y1": -5,
      "x2": 3.75,
      "y2": -5,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798097658140-56pn"
    },
    {
      "layerId": "floor-1",
      "kind": "wall",
      "x1": -1,
      "y1": -6.5,
      "x2": -4.25,
      "y2": -6.5,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798097679524-q8kk"
    },
    {
      "layerId": "floor-1",
      "kind": "wall",
      "x1": 3.75,
      "y1": -8,
      "x2": 0,
      "y2": -8,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798097869060-28sk"
    },
    {
      "layerId": "floor-1",
      "kind": "wall",
      "x1": 0,
      "y1": -8,
      "x2": 0,
      "y2": -7,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798097870532-l4c2"
    },
    {
      "layerId": "floor-1",
      "kind": "wall",
      "x1": 0,
      "y1": -9.5,
      "x2": 0,
      "y2": -9,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798097888071-tf9c"
    },
    {
      "layerId": "floor-1",
      "kind": "wall",
      "x1": 3.75,
      "y1": -8,
      "x2": 3.75,
      "y2": -9.5,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798097908340-skip"
    },
    {
      "layerId": "floor-1",
      "kind": "wall",
      "x1": 3.75,
      "y1": -8,
      "x2": 6,
      "y2": -8,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798097915764-2k3u"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": 3,
      "y1": -6,
      "x2": 4,
      "y2": -6,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798113344150-wnjv"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": 3,
      "y1": -2,
      "x2": 4,
      "y2": -2,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798113346728-7lws"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": 3,
      "y1": 0.25,
      "x2": 4,
      "y2": 0.25,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798113349728-u9a3"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": -0.75,
      "y1": 4.75,
      "x2": 0.25,
      "y2": 4.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798113361160-y9pw"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": -4.25,
      "y1": 2.75,
      "x2": -0.75,
      "y2": 2.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798113423256-324q"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "wall",
      "x1": 0.75,
      "y1": -8,
      "x2": 1.75,
      "y2": -8,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798120432039-soan"
    },
    {
      "layerId": "floor-1",
      "kind": "wall",
      "x1": -4.25,
      "y1": -9.5,
      "x2": 6,
      "y2": -9.5,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798130295875-1jxo"
    },
    {
      "layerId": "floor-1",
      "kind": "wall",
      "x1": -1,
      "y1": -6.5,
      "x2": -1,
      "y2": -6.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798131489341-k5o5"
    },
    {
      "layerId": "floor-1",
      "kind": "wall",
      "x1": -1,
      "y1": -7.75,
      "x2": -1,
      "y2": -9.5,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798131496026-x58j"
    }
  ],
  "windows": [
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "window",
      "x1": -4.25,
      "y1": -0.5,
      "x2": -4.25,
      "y2": 2,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798091940358-32-uor8"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "window",
      "x1": 5,
      "y1": -4.75,
      "x2": 5,
      "y2": -3.25,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798096469132-7kov"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "window",
      "x1": 1.25,
      "y1": 4.75,
      "x2": 4,
      "y2": 4.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798096486437-u70a"
    },
    {
      "layerId": "floor-1",
      "kind": "window",
      "x1": -3,
      "y1": -9.5,
      "x2": -2,
      "y2": -9.5,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798112768550-mfoh"
    },
    {
      "layerId": "floor-1",
      "kind": "window",
      "x1": -4.25,
      "y1": -5.75,
      "x2": -4.25,
      "y2": -2.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798112776256-1t9i"
    },
    {
      "layerId": "floor-1",
      "kind": "window",
      "x1": -4.25,
      "y1": -1.5,
      "x2": -4.25,
      "y2": -0.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798112787943-cq3i"
    },
    {
      "layerId": "floor-1",
      "kind": "window",
      "x1": -4.25,
      "y1": 0.5,
      "x2": -4.25,
      "y2": 2.25,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798112808904-iol1"
    },
    {
      "layerId": "floor-1",
      "kind": "window",
      "x1": -4,
      "y1": 2.75,
      "x2": -2,
      "y2": 2.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798112812048-zqus"
    },
    {
      "layerId": "floor-1",
      "kind": "window",
      "x1": 3.75,
      "y1": 1,
      "x2": 3.75,
      "y2": 2,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798112825031-p71u"
    },
    {
      "layerId": "floor-1",
      "kind": "window",
      "x1": 3.75,
      "y1": -4.5,
      "x2": 3.75,
      "y2": -3.25,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798112833159-43or"
    },
    {
      "layerId": "floor-1",
      "kind": "window",
      "x1": 3.75,
      "y1": -7.25,
      "x2": 3.75,
      "y2": -6.25,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798112837135-2war"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "window",
      "x1": -3.75,
      "y1": 2.75,
      "x2": -1.75,
      "y2": 2.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798113397192-piw6"
    }
  ],
  "doors": [
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "door",
      "x1": -0.5,
      "y1": 0.25,
      "x2": 0.25,
      "y2": 0.25,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798091940358-24-uor8"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "door",
      "x1": -0.5,
      "y1": -2.25,
      "x2": -0.5,
      "y2": -3,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798091940358-26-uor8"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "door",
      "x1": -0.25,
      "y1": -6,
      "x2": 0.5,
      "y2": -6,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798091940358-27-uor8"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "door",
      "x1": -4.25,
      "y1": -1.75,
      "x2": -4.25,
      "y2": -1,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798091940358-28-uor8"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "door",
      "x1": -1,
      "y1": 2.75,
      "x2": -1.75,
      "y2": 2.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798091940358-29-uor8"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "door",
      "x1": 1,
      "y1": -6,
      "x2": 1,
      "y2": -6.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798095423275-not3"
    },
    {
      "layerId": "floor-1",
      "kind": "door",
      "x1": -1,
      "y1": 2.75,
      "x2": -1.75,
      "y2": 2.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798112702866-cv9o"
    },
    {
      "layerId": "floor-1",
      "kind": "door",
      "x1": -0.75,
      "y1": 1,
      "x2": -0.25,
      "y2": 0.5,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798112709584-i2rw"
    },
    {
      "layerId": "floor-1",
      "kind": "door",
      "x1": 0,
      "y1": 0,
      "x2": 0,
      "y2": -0.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798112718976-kgz5"
    },
    {
      "layerId": "floor-1",
      "kind": "door",
      "x1": 0,
      "y1": -5.25,
      "x2": 0,
      "y2": -6,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798112740121-iikc"
    },
    {
      "layerId": "floor-1",
      "kind": "door",
      "x1": 0.25,
      "y1": -9.5,
      "x2": 1,
      "y2": -9.5,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798112746816-10k1"
    },
    {
      "layerId": "floor-1",
      "kind": "door",
      "x1": 3.75,
      "y1": -8.25,
      "x2": 3.75,
      "y2": -9,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798130480679-48x5"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "door",
      "x1": 0.75,
      "y1": -0.75,
      "x2": 0,
      "y2": -0.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798206843941-ca7e"
    }
  ],
  "glassWalls": [
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "glass",
      "x1": -2.5,
      "y1": -8,
      "x2": -5.5,
      "y2": -8,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798091940358-44-uor8"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "glass",
      "x1": -5.5,
      "y1": -8,
      "x2": -5.5,
      "y2": -4,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798208205765-bhed"
    }
  ],
  "fences": [],
  "balconyEdges": [
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "balcony",
      "x1": -5.5,
      "y1": -2.5,
      "x2": -7,
      "y2": -2.5,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798091940358-36-uor8"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "balcony",
      "x1": -7,
      "y1": -2.5,
      "x2": -7,
      "y2": 2.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798091940358-37-uor8"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "balcony",
      "x1": -7,
      "y1": 2.75,
      "x2": -4.25,
      "y2": 2.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798091940358-38-uor8"
    },
    {
      "layerId": "floor-1",
      "kind": "balcony",
      "x1": -7,
      "y1": 2.75,
      "x2": -7,
      "y2": -2,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798092028834-5yp1"
    },
    {
      "layerId": "floor-1",
      "kind": "balcony",
      "x1": -7,
      "y1": 2.75,
      "x2": -7,
      "y2": 4,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798092234339-w08b"
    },
    {
      "layerId": "floor-1",
      "kind": "balcony",
      "x1": -7,
      "y1": 4,
      "x2": -4.25,
      "y2": 4,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798092237832-tdg0"
    },
    {
      "layerId": "floor-1",
      "kind": "balcony",
      "x1": -4.25,
      "y1": 4,
      "x2": -4.25,
      "y2": 6.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798092244001-86m1"
    },
    {
      "layerId": "floor-1",
      "kind": "balcony",
      "x1": 7.5,
      "y1": 6.75,
      "x2": 7.5,
      "y2": -2,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798094327563-phf7"
    },
    {
      "layerId": "floor-1",
      "kind": "balcony",
      "x1": 7.5,
      "y1": -2,
      "x2": 5,
      "y2": -2,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798094329268-m5uf"
    },
    {
      "layerId": "floor-1",
      "kind": "balcony",
      "x1": -4.25,
      "y1": 6.75,
      "x2": 7.5,
      "y2": 6.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798094365834-0tzd"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "balcony",
      "x1": 5.75,
      "y1": 6.75,
      "x2": -1,
      "y2": 6.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798095365893-7vva"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "balcony",
      "x1": 5.75,
      "y1": 6.75,
      "x2": 6.75,
      "y2": 6.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798096508101-gl47"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "balcony",
      "x1": 6.75,
      "y1": 6.75,
      "x2": 6.75,
      "y2": 1,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798096509324-wj8b"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "balcony",
      "x1": 6.75,
      "y1": 1,
      "x2": 5,
      "y2": 1,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798096510603-2qh3"
    },
    {
      "layerId": "floor-1",
      "kind": "balcony",
      "x1": -7,
      "y1": -2,
      "x2": -4.25,
      "y2": -2,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798096653531-j6il"
    },
    {
      "layerId": "floor-1",
      "kind": "balcony",
      "x1": 5,
      "y1": -2,
      "x2": 3.75,
      "y2": -2,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798112857488-4uiw"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "balcony",
      "x1": -1.5,
      "y1": 2.75,
      "x2": -1.5,
      "y2": 6.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798113390209-s2cc"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "balcony",
      "x1": -1.5,
      "y1": 6.75,
      "x2": -0.5,
      "y2": 6.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798113390976-cd0n"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "balcony",
      "x1": -1.5,
      "y1": -8,
      "x2": 0.75,
      "y2": -8,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798120424012-778z"
    }
  ],
  "floorSlabs": [
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "floor_slab",
      "x1": 3.5,
      "y1": -8,
      "x2": 3.5,
      "y2": -9.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798212177601-5fkf"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "floor_slab",
      "x1": 3.5,
      "y1": -9.75,
      "x2": 6.25,
      "y2": -9.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798212178912-2f79"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "floor_slab",
      "x1": 6.25,
      "y1": -9.75,
      "x2": 6.25,
      "y2": -7.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798212201498-wng1"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "floor_slab",
      "x1": 6.25,
      "y1": -7.75,
      "x2": 5,
      "y2": -7.75,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798212202249-3bdk"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "floor_slab",
      "x1": 5,
      "y1": -7.75,
      "x2": 5,
      "y2": -8,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798212204290-cwl8"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "floor_slab",
      "x1": 5,
      "y1": -8,
      "x2": 3.5,
      "y2": -8,
      "hingeSide": "start",
      "swingDir": 1,
      "id": "line-1798212205321-0yzu"
    }
  ],
  "floorCuts": [],
  "floorZones": [
    {
      "id": "fzone-1798128052235-lo8b",
      "layerId": "floor-1",
      "points": [
        {
          "x": -4.25,
          "y": -9.5
        },
        {
          "x": -4.25,
          "y": -2
        },
        {
          "x": 0,
          "y": -2
        },
        {
          "x": 0,
          "y": -5
        },
        {
          "x": 3.75,
          "y": -5
        },
        {
          "x": 3.75,
          "y": -8
        },
        {
          "x": 6,
          "y": -8
        },
        {
          "x": 6,
          "y": -9.5
        }
      ],
      "wallHeightPercent": 150
    },
    {
      "id": "fzone-1798212260752-cswe",
      "layerId": "layer-floor-1798091915632",
      "points": [
        {
          "x": 3.5,
          "y": -8
        },
        {
          "x": 3.5,
          "y": -9.75
        },
        {
          "x": 6.25,
          "y": -9.75
        },
        {
          "x": 6.25,
          "y": -7.75
        },
        {
          "x": 5,
          "y": -7.75
        },
        {
          "x": 5,
          "y": -8
        }
      ],
      "wallHeightPercent": 150
    }
  ],
  "balconies": [],
  "poles": [
    {
      "layerId": "layer-floor-1798091915632",
      "x": 5,
      "y": -8.5,
      "size": 0.25,
      "shape": "square",
      "id": "pole-1798209581638-kw34"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "x": 5,
      "y": -9.5,
      "size": 0.25,
      "shape": "square",
      "id": "pole-1798209582945-keen"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "x": 6,
      "y": -9.5,
      "size": 0.25,
      "shape": "square",
      "id": "pole-1798209583941-jx4t"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "x": 6,
      "y": -8.5,
      "size": 0.25,
      "shape": "square",
      "id": "pole-1798209585030-s0dw"
    }
  ],
  "staircases": [
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "staircase",
      "x": -4.25,
      "y": -6.25,
      "w": 1.25,
      "h": 4,
      "direction": "up_north",
      "cutOpeningAbove": true,
      "id": "rect-1798091940358-0-uor8",
      "floorPin": {
        "x": -3.5,
        "y": -6.25
      },
      "stairLink": "A"
    },
    {
      "layerId": "floor-1",
      "kind": "staircase",
      "x": -3,
      "y": -1.5,
      "w": 1.5,
      "h": 1,
      "direction": "up_west",
      "cutOpeningAbove": true,
      "id": "rect-1798096058583-zn35",
      "stairLink": "A"
    },
    {
      "layerId": "floor-1",
      "kind": "staircase",
      "x": -1,
      "y": -3,
      "w": 1,
      "h": 1,
      "direction": "up_south",
      "cutOpeningAbove": true,
      "id": "rect-1798097016269-aady",
      "floorPin": {
        "x": -0.5,
        "y": -2
      },
      "floorConnection": "going_up"
    }
  ],
  "roof": {
    "slopes": [],
    "edgesAndRidges": [
      {
        "layerId": "layer-roof-1798115183375-45c",
        "kind": "roof_ridge",
        "x1": -0.75,
        "y1": 2.75,
        "x2": -2.25,
        "y2": 2.75,
        "hingeSide": "start",
        "swingDir": 1,
        "id": "line-1798115339072-tlb7"
      },
      {
        "layerId": "layer-roof-1798115183375-45c",
        "kind": "roof_ridge",
        "x1": -2.25,
        "y1": 2.75,
        "x2": -5,
        "y2": 2.75,
        "hingeSide": "start",
        "swingDir": 1,
        "id": "line-1798115346057-er0j"
      },
      {
        "layerId": "layer-roof-1798115183375-45c",
        "kind": "roof_ridge",
        "x1": -5,
        "y1": 2.75,
        "x2": -5,
        "y2": 6.75,
        "hingeSide": "start",
        "swingDir": 1,
        "id": "line-1798115372328-u2or"
      },
      {
        "layerId": "layer-roof-1798115183375-45c",
        "kind": "roof_ridge",
        "x1": -5,
        "y1": 6.75,
        "x2": -0.75,
        "y2": 6.75,
        "hingeSide": "start",
        "swingDir": 1,
        "id": "line-1798115387682-1hun"
      },
      {
        "layerId": "layer-roof-1798115183375-45c",
        "kind": "roof_ridge",
        "x1": -0.75,
        "y1": 6.75,
        "x2": -0.75,
        "y2": 2.75,
        "hingeSide": "start",
        "swingDir": 1,
        "id": "line-1798115389409-05q9"
      },
      {
        "layerId": "layer-roof-1798115183375-45c",
        "kind": "roof_ridge",
        "x1": 5,
        "y1": 4.75,
        "x2": 5,
        "y2": 6.75,
        "hingeSide": "start",
        "swingDir": 1,
        "id": "line-1798115662304-c3dw"
      },
      {
        "layerId": "layer-roof-1798115183375-45c",
        "kind": "roof_ridge",
        "x1": 5,
        "y1": 6.75,
        "x2": 7.5,
        "y2": 6.75,
        "hingeSide": "start",
        "swingDir": 1,
        "id": "line-1798115678161-lhgg"
      },
      {
        "layerId": "layer-roof-1798115183375-45c",
        "kind": "roof_ridge",
        "x1": 7.5,
        "y1": 6.75,
        "x2": 7.5,
        "y2": -2,
        "hingeSide": "start",
        "swingDir": 1,
        "id": "line-1798115679840-25t7"
      },
      {
        "layerId": "layer-roof-1798115183375-45c",
        "kind": "roof_ridge",
        "x1": 5,
        "y1": -2,
        "x2": 5,
        "y2": 4.75,
        "hingeSide": "start",
        "swingDir": 1,
        "id": "line-1798115682272-godu"
      },
      {
        "layerId": "layer-roof-1798115183375-45c",
        "kind": "roof_ridge",
        "x1": 7.5,
        "y1": -2,
        "x2": 7.5,
        "y2": -8,
        "hingeSide": "start",
        "swingDir": 1,
        "id": "line-1798115774833-z3nf"
      },
      {
        "layerId": "layer-roof-1798115183375-45c",
        "kind": "roof_ridge",
        "x1": 7.5,
        "y1": -8,
        "x2": 5,
        "y2": -8,
        "hingeSide": "start",
        "swingDir": 1,
        "id": "line-1798115776921-d8uz"
      },
      {
        "layerId": "layer-roof-1798115183375-45c",
        "kind": "roof_ridge",
        "x1": 5,
        "y1": -8,
        "x2": 5,
        "y2": -1.75,
        "hingeSide": "start",
        "swingDir": 1,
        "id": "line-1798115779057-guy8"
      },
      {
        "layerId": "layer-roof-1798115483992-hy3",
        "kind": "roof_ridge",
        "x1": -1.75,
        "y1": 2.75,
        "x2": 6,
        "y2": 2.75,
        "hingeSide": "start",
        "swingDir": 1,
        "id": "line-1798115938851-39v0"
      },
      {
        "layerId": "layer-roof-1798115483992-hy3",
        "kind": "roof_ridge",
        "x1": 6,
        "y1": 8.25,
        "x2": -1.75,
        "y2": 8.25,
        "hingeSide": "start",
        "swingDir": 1,
        "id": "line-1798115949217-4ajd"
      },
      {
        "layerId": "layer-roof-1798128129037-23n",
        "kind": "roof_ridge",
        "x1": -6,
        "y1": -8,
        "x2": -6,
        "y2": -11.75,
        "hingeSide": "start",
        "swingDir": 1,
        "id": "line-1798128150988-m76s"
      },
      {
        "layerId": "layer-roof-1798128129037-23n",
        "kind": "roof_ridge",
        "x1": -6,
        "y1": -11.75,
        "x2": 3.75,
        "y2": -11.75,
        "hingeSide": "start",
        "swingDir": 1,
        "id": "line-1798128154424-gh3g"
      },
      {
        "layerId": "layer-roof-1798128129037-23n",
        "kind": "roof_ridge",
        "x1": 3.75,
        "y1": -11.75,
        "x2": 3.75,
        "y2": -8,
        "hingeSide": "start",
        "swingDir": 1,
        "id": "line-1798128156605-1azf"
      },
      {
        "layerId": "layer-roof-1798128129037-23n",
        "kind": "roof_ridge",
        "x1": 3.75,
        "y1": -8,
        "x2": -4.25,
        "y2": -8,
        "hingeSide": "start",
        "swingDir": 1,
        "id": "line-1798128157813-n2ou"
      },
      {
        "layerId": "layer-roof-1798128129037-23n",
        "kind": "roof_ridge",
        "x1": -6,
        "y1": -8,
        "x2": -6,
        "y2": -2,
        "hingeSide": "start",
        "swingDir": 1,
        "id": "line-1798128426960-yw04"
      },
      {
        "layerId": "layer-roof-1798128129037-23n",
        "kind": "roof_ridge",
        "x1": -6,
        "y1": -2,
        "x2": -4.25,
        "y2": -2,
        "hingeSide": "start",
        "swingDir": 1,
        "id": "line-1798128428313-7886"
      },
      {
        "layerId": "layer-roof-1798128129037-23n",
        "kind": "roof_ridge",
        "x1": -4.25,
        "y1": -2,
        "x2": -4.25,
        "y2": -8,
        "hingeSide": "start",
        "swingDir": 1,
        "id": "line-1798128440728-6ilc"
      },
      {
        "layerId": "layer-roof-1798116027199-mst",
        "kind": "roof_ridge",
        "x1": -7,
        "y1": -9.5,
        "x2": 6.25,
        "y2": -9.5,
        "hingeSide": "start",
        "swingDir": 1,
        "id": "line-1798129674494-hq53"
      },
      {
        "layerId": "layer-roof-1798116027199-mst",
        "kind": "roof_ridge",
        "x1": -7,
        "y1": 3.5,
        "x2": 6.25,
        "y2": 3.5,
        "hingeSide": "start",
        "swingDir": 1,
        "id": "line-1798129805791-boyn"
      },
      {
        "layerId": "layer-roof-1798115483992-hy3",
        "kind": "roof_ridge",
        "x1": -1.75,
        "y1": 8.25,
        "x2": -1.75,
        "y2": 2.75,
        "hingeSide": "start",
        "swingDir": 1,
        "id": "line-1798207188890-rnsg"
      },
      {
        "layerId": "layer-roof-1798115483992-hy3",
        "kind": "roof_ridge",
        "x1": 6,
        "y1": 8.25,
        "x2": 6,
        "y2": 2.75,
        "hingeSide": "start",
        "swingDir": 1,
        "id": "line-1798207194961-yo55"
      },
      {
        "layerId": "layer-roof-1798116027199-mst",
        "kind": "roof_ridge",
        "x1": -7,
        "y1": -9.5,
        "x2": -7,
        "y2": 3.5,
        "hingeSide": "start",
        "swingDir": 1,
        "id": "line-1798209206771-tpd4"
      },
      {
        "layerId": "layer-roof-1798116027199-mst",
        "kind": "roof_ridge",
        "x1": 6.25,
        "y1": -9.5,
        "x2": 6.25,
        "y2": 3.5,
        "hingeSide": "start",
        "swingDir": 1,
        "id": "line-1798209210844-jyeg"
      }
    ],
    "heightPoints": [
      {
        "layerId": "layer-roof-1798115183375-45c",
        "x": -0.75,
        "y": 2.75,
        "level": 1,
        "id": "rpoint-1798115407839-9knx"
      },
      {
        "layerId": "layer-roof-1798115183375-45c",
        "x": -2,
        "y": 2.75,
        "level": 1,
        "id": "rpoint-1798115423031-snrz"
      },
      {
        "layerId": "layer-roof-1798115183375-45c",
        "x": -5,
        "y": 2.75,
        "level": 2,
        "id": "rpoint-1798115431306-pdy0"
      },
      {
        "layerId": "layer-roof-1798115183375-45c",
        "x": -5,
        "y": 6.75,
        "level": 2,
        "id": "rpoint-1798115432824-ru9f"
      },
      {
        "layerId": "layer-roof-1798115183375-45c",
        "x": -0.75,
        "y": 6.75,
        "level": 2,
        "id": "rpoint-1798115434017-4fvg"
      },
      {
        "layerId": "layer-roof-1798115183375-45c",
        "x": 5,
        "y": 4.25,
        "level": 1,
        "id": "rpoint-1798115731145-5oc6"
      },
      {
        "layerId": "layer-roof-1798115183375-45c",
        "x": 5,
        "y": -5.5,
        "level": 1,
        "id": "rpoint-1798115788803-4zjz"
      },
      {
        "layerId": "layer-roof-1798115183375-45c",
        "x": 5,
        "y": -8,
        "level": 2,
        "id": "rpoint-1798115792048-4xcj"
      },
      {
        "layerId": "layer-roof-1798115183375-45c",
        "x": 7.5,
        "y": -8,
        "level": 2,
        "id": "rpoint-1798115792967-gx8d"
      },
      {
        "layerId": "layer-roof-1798115183375-45c",
        "x": 7.5,
        "y": 6.75,
        "level": 2,
        "id": "rpoint-1798115794329-trkb"
      },
      {
        "layerId": "layer-roof-1798115183375-45c",
        "x": 5,
        "y": 6.75,
        "level": 2,
        "id": "rpoint-1798115795727-xvs3"
      },
      {
        "layerId": "layer-roof-1798115483992-hy3",
        "x": 3.5,
        "y": 2.75,
        "level": 1,
        "id": "rpoint-1798116011217-m589"
      },
      {
        "layerId": "layer-roof-1798128129037-23n",
        "x": 3.75,
        "y": -8,
        "level": 1,
        "id": "rpoint-1798128177788-w4gp"
      },
      {
        "layerId": "layer-roof-1798128129037-23n",
        "x": 3.75,
        "y": -11.75,
        "level": 3,
        "id": "rpoint-1798128318543-3mjk"
      },
      {
        "layerId": "layer-roof-1798128129037-23n",
        "x": -6,
        "y": -11.75,
        "level": 3,
        "id": "rpoint-1798128319592-56e4"
      },
      {
        "layerId": "layer-roof-1798128129037-23n",
        "x": -4.25,
        "y": -2,
        "level": 1,
        "id": "rpoint-1798128451832-x393"
      },
      {
        "layerId": "layer-roof-1798128129037-23n",
        "x": -4.25,
        "y": -8,
        "level": 1,
        "id": "rpoint-1798128492602-srgj"
      },
      {
        "layerId": "layer-roof-1798128129037-23n",
        "x": -6,
        "y": -2,
        "level": 3,
        "id": "rpoint-1798128496586-rbqp"
      },
      {
        "layerId": "layer-roof-1798116027199-mst",
        "x": 6.25,
        "y": -9.5,
        "level": 3,
        "id": "rpoint-1798129724702-r3gb"
      },
      {
        "layerId": "layer-roof-1798116027199-mst",
        "x": -7,
        "y": -9.5,
        "level": 3,
        "id": "rpoint-1798129727734-rthb"
      },
      {
        "layerId": "layer-roof-1798115483992-hy3",
        "x": 0.75,
        "y": 2.75,
        "level": 1,
        "id": "rpoint-1798207238284-dht8"
      },
      {
        "layerId": "layer-roof-1798115483992-hy3",
        "x": -1.75,
        "y": 2.75,
        "level": 3,
        "id": "rpoint-1798209054838-8u71"
      },
      {
        "layerId": "layer-roof-1798115483992-hy3",
        "x": 6,
        "y": 2.75,
        "level": 3,
        "id": "rpoint-1798209056184-b4hu"
      },
      {
        "layerId": "layer-roof-1798115483992-hy3",
        "x": -1.75,
        "y": 8.25,
        "level": 3,
        "id": "rpoint-1798209057466-8o8k"
      },
      {
        "layerId": "layer-roof-1798115483992-hy3",
        "x": 6,
        "y": 8.25,
        "level": 3,
        "id": "rpoint-1798209058802-tt66"
      },
      {
        "layerId": "layer-roof-1798116027199-mst",
        "x": -7,
        "y": 3.5,
        "level": 3,
        "id": "rpoint-1798209223221-u48n"
      },
      {
        "layerId": "layer-roof-1798116027199-mst",
        "x": 6.25,
        "y": 3.5,
        "level": 3,
        "id": "rpoint-1798209224492-5o0b"
      },
      {
        "layerId": "layer-roof-1798116027199-mst",
        "x": -0.5,
        "y": -4.5,
        "level": 1,
        "id": "rpoint-1798209239220-mc4e"
      },
      {
        "layerId": "layer-roof-1798116027199-mst",
        "x": -0.5,
        "y": -2.25,
        "level": 1,
        "id": "rpoint-1798209259390-fhnm"
      }
    ]
  },
  "smartDevices": [
    {
      "layerId": "floor-1",
      "kind": "bulb",
      "x": -2.25,
      "y": 1.5,
      "name": "BULB 1",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/bulb_1",
      "id": "dev-1798130563391-zd94"
    },
    {
      "layerId": "floor-1",
      "kind": "bulb",
      "x": 1.5,
      "y": 1.5,
      "name": "BULB 2",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/bulb_2",
      "id": "dev-1798130567784-610d"
    },
    {
      "layerId": "floor-1",
      "kind": "bulb",
      "x": 1.75,
      "y": -2.5,
      "name": "BULB 3",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/bulb_3",
      "id": "dev-1798130572023-stb8"
    },
    {
      "layerId": "floor-1",
      "kind": "bulb",
      "x": -2.25,
      "y": -5,
      "name": "BULB 4",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/bulb_4",
      "id": "dev-1798130578438-7bv3"
    },
    {
      "layerId": "floor-1",
      "kind": "bulb",
      "x": 2,
      "y": -6.5,
      "name": "BULB 5",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/bulb_5",
      "id": "dev-1798130584374-il5p"
    },
    {
      "layerId": "floor-1",
      "kind": "bulb",
      "x": 5,
      "y": -8.75,
      "name": "BULB 6",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/bulb_6",
      "id": "dev-1798130586825-1sqq"
    },
    {
      "layerId": "floor-1",
      "kind": "bulb",
      "x": 2,
      "y": -8.75,
      "name": "BULB 7",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/bulb_7",
      "id": "dev-1798130589694-cxpk"
    },
    {
      "layerId": "floor-1",
      "kind": "bulb",
      "x": -2.5,
      "y": -8,
      "name": "BULB 8",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/bulb_8",
      "id": "dev-1798130592581-2bgr"
    },
    {
      "layerId": "floor-1",
      "kind": "bulb",
      "x": -5.5,
      "y": 1,
      "name": "BULB 9",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/bulb_9",
      "id": "dev-1798130599046-jfvt"
    },
    {
      "layerId": "floor-1",
      "kind": "bulb",
      "x": -5.75,
      "y": -6.25,
      "name": "BULB 10",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/bulb_10",
      "id": "dev-1798130624072-2rnj"
    },
    {
      "layerId": "floor-1",
      "kind": "bulb",
      "x": 0,
      "y": -11,
      "name": "BULB 11",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/bulb_11",
      "id": "dev-1798130627638-mqk2"
    },
    {
      "layerId": "floor-1",
      "kind": "bulb",
      "x": 5,
      "y": 4,
      "name": "BULB 12",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/bulb_12",
      "id": "dev-1798130652929-88az"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "bulb",
      "x": -2.5,
      "y": -0.5,
      "name": "BULB 13",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/bulb_13",
      "id": "dev-1798130790735-yv7a"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "bulb",
      "x": -2.5,
      "y": -5,
      "name": "BULB 14",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/bulb_14",
      "id": "dev-1798130792764-s4g9"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "bulb",
      "x": -5.75,
      "y": 1.75,
      "name": "BULB 15",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/bulb_15",
      "id": "dev-1798130805855-1csq"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "bulb",
      "x": -5.75,
      "y": -1,
      "name": "BULB 16",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/bulb_16",
      "id": "dev-1798130807752-fpol"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "bulb",
      "x": 2.25,
      "y": 2.5,
      "name": "BULB 17",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/bulb_17",
      "id": "dev-1798130813231-i3ny"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "bulb",
      "x": 2.75,
      "y": -1,
      "name": "BULB 18",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/bulb_18",
      "id": "dev-1798130815498-4eyd"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "bulb",
      "x": 2.25,
      "y": -4,
      "name": "BULB 19",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/bulb_19",
      "id": "dev-1798130817487-l5f2"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "bulb",
      "x": 3,
      "y": -7,
      "name": "BULB 20",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/bulb_20",
      "id": "dev-1798130819087-8b4w"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "bulb",
      "x": 0.25,
      "y": -7.25,
      "name": "BULB 21",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/bulb_21",
      "id": "dev-1798130821607-2qey"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "bulb",
      "x": -1,
      "y": -7.25,
      "name": "BULB 22",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/bulb_22",
      "id": "dev-1798130822868-j3uf"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "bulb",
      "x": -3.5,
      "y": 3.75,
      "name": "BULB 23",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/bulb_23",
      "id": "dev-1798130856170-yx45"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "bulb",
      "x": -2,
      "y": 3.75,
      "name": "BULB 24",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/bulb_24",
      "id": "dev-1798130859496-aebs"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "bulb",
      "x": 2,
      "y": 5.75,
      "name": "BULB 25",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/bulb_25",
      "id": "dev-1798130878785-g2ml"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "bulb",
      "x": 6,
      "y": 3.5,
      "name": "BULB 26",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/bulb_26",
      "id": "dev-1798130882712-cehx"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "bulb",
      "x": 6,
      "y": -1.5,
      "name": "BULB 27",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/bulb_27",
      "id": "dev-1798130884120-fpvl"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "bulb",
      "x": 6,
      "y": -6.25,
      "name": "BULB 28",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/bulb_28",
      "id": "dev-1798130885232-awmi"
    },
    {
      "layerId": "floor-1",
      "kind": "fan",
      "x": -2.25,
      "y": 0.25,
      "name": "FAN 1",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/fan_1",
      "id": "dev-1798132580524-xoir"
    },
    {
      "layerId": "floor-1",
      "kind": "tv",
      "x": -2.75,
      "y": 2.5,
      "name": "TV 1",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/tv_1",
      "id": "dev-1798132596336-ec2r"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "ac",
      "x": 4.5,
      "y": -4,
      "name": "AC 1",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/ac_1",
      "id": "dev-1798132624530-jwez"
    },
    {
      "layerId": "layer-floor-1798091915632",
      "kind": "ac",
      "x": 4.5,
      "y": 2.5,
      "name": "AC 2",
      "room": "Room",
      "zigbeeTopic": "zigbee2mqtt/ac_2",
      "id": "dev-1798132628311-5gq9"
    }
  ]
};
