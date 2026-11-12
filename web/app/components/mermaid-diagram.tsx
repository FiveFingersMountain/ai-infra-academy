"use client";
import { useEffect, useId, useState } from "react";

export function MermaidDiagram({source}:{source:string}) {
  const id=useId().replace(/[^a-zA-Z0-9]/g,"");
  const [svg,setSvg]=useState(""); const [failed,setFailed]=useState(false);
  useEffect(()=>{let active=true;setSvg("");setFailed(false);
    import("mermaid").then(async({default:mermaid})=>{
      mermaid.initialize({startOnLoad:false,securityLevel:"strict",suppressErrorRendering:true,
        theme:"base",fontFamily:'"Segoe UI", "Microsoft YaHei", sans-serif',
        themeVariables:{background:"#111a23",primaryColor:"#1b2c38",primaryTextColor:"#e5ecef",primaryBorderColor:"#6d8c95",lineColor:"#d8a878",secondaryColor:"#17332c",tertiaryColor:"#182634",clusterBkg:"#101c26",clusterBorder:"#38515f",fontSize:"13px"},
        flowchart:{htmlLabels:false,useMaxWidth:true},timeline:{useMaxWidth:true}});
      const result=await mermaid.render(`diagram${id}`,source);
      if(active)setSvg(result.svg);
    }).catch(()=>{if(active)setFailed(true);});
    return()=>{active=false;};
  },[id,source]);
  return <figure className="ac-mermaid"><figcaption>结构与流程</figcaption>{svg?<div className="ac-mermaid-svg" role="img" aria-label="本节结构与流程图" dangerouslySetInnerHTML={{__html:svg}}/>:!failed?<p role="status">正在绘制流程图…</p>:<p>请展开结构文本查看这张图。</p>}<details><summary>查看图表结构文本</summary><pre className="md-code"><code>{source}</code></pre></details></figure>;
}
