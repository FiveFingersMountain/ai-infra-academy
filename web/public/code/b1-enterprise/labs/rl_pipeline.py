"""Deterministic CPU simulation of bounded rollout queues and policy staleness.

This is an infrastructure model, not an RL algorithm or a convergence experiment.
"""
import argparse
from collections import deque


def simulate(ticks=20,capacity=4,produce_every=1,learn_every=3,max_staleness=1):
    if min(ticks,capacity,produce_every,learn_every)<=0 or max_staleness<0:
        raise ValueError("Positive cadence/capacity required; staleness >= 0")
    queue=deque();version=0;accepted=dropped=backpressured=0;trace=[]
    for tick in range(ticks):
        if tick%produce_every==0:
            if len(queue)<capacity:queue.append({"policy_version":version,"created":tick})
            else:backpressured+=1
        if tick%learn_every==0 and queue:
            sample=queue.popleft();staleness=version-sample["policy_version"]
            if staleness>max_staleness:dropped+=1
            else:accepted+=1;version+=1
            trace.append({"tick":tick,"sample_version":sample["policy_version"],"current_version":version,"age":tick-sample["created"],"staleness_before_update":staleness})
    return {"accepted":accepted,"stale_dropped":dropped,"producer_backpressure":backpressured,"pending":len(queue),"trace":trace}


if __name__=="__main__":
    import json
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("--ticks",type=int,default=20);p.add_argument("--capacity",type=int,default=4);p.add_argument("--learn-every",type=int,default=3);a=p.parse_args()
    print(json.dumps(simulate(ticks=a.ticks,capacity=a.capacity,learn_every=a.learn_every),indent=2))
