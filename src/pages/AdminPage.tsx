import { useState, useEffect } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { PlayIcon, Square, TimerIcon, TrophyIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface Project {
  id: string;
  title: string;
  description: string;
  display_order: number;
}

interface Vote {
  project_id: string;
}

interface VotingSession {
  id: string;
  is_active: boolean;
  start_time: string | null;
  end_time: string | null;
  duration_minutes: number;
}

const AdminPage = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [votes, setVotes] = useState<Vote[]>([]);
  const [session, setSession] = useState<VotingSession | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [showDevelopmentTimer, setShowDevelopmentTimer] = useState(false);
  const [developmentTimeLeft, setDevelopmentTimeLeft] = useState(45 * 60); // 45 minutes
  const { toast } = useToast();

  const qrUrl = `${window.location.origin}/vote`;

  useEffect(() => {
    fetchData();
    setupRealtimeSubscription();
  }, []);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (session?.is_active && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            stopVoting();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [session?.is_active, timeLeft]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (showDevelopmentTimer && developmentTimeLeft > 0) {
      interval = setInterval(() => {
        setDevelopmentTimeLeft((prev) => {
          if (prev <= 1) {
            toast({ title: "Development time completed!", description: "The 45-minute development session has ended." });
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [showDevelopmentTimer, developmentTimeLeft, toast]);

  const fetchData = async () => {
    const [projectsRes, votesRes, sessionRes] = await Promise.all([
      supabase.from("projects").select("*").order("display_order"),
      supabase.from("votes").select("project_id"),
      supabase.from("voting_sessions").select("*").order("created_at", { ascending: false }).limit(1).single()
    ]);

    if (projectsRes.data) setProjects(projectsRes.data);
    if (votesRes.data) setVotes(votesRes.data);
    if (sessionRes.data) setSession(sessionRes.data);
  };

  const setupRealtimeSubscription = () => {
    const channel = supabase
      .channel('voting-updates')
      .on('postgres_changes', 
        { event: 'INSERT', schema: 'public', table: 'votes' },
        (payload) => {
          setVotes(prev => [...prev, payload.new as Vote]);
          // Play sound effect for new vote
          playVoteSound();
        }
      )
      .on('postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'voting_sessions' },
        (payload) => {
          setSession(payload.new as VotingSession);
        }
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  };

  const playVoteSound = () => {
    const audio = new Audio('/vote-sound.mp3');
    audio.volume = 0.3;
    audio.play().catch(() => {
      // Fallback if audio doesn't play
    });
  };

  const startVoting = async () => {
    if (!session) return;

    const startTime = new Date().toISOString();
    const endTime = new Date(Date.now() + session.duration_minutes * 60 * 1000).toISOString();

    const { error } = await supabase
      .from("voting_sessions")
      .update({
        is_active: true,
        start_time: startTime,
        end_time: endTime
      })
      .eq("id", session.id);

    if (error) {
      toast({ title: "Error", description: "Failed to start voting", variant: "destructive" });
    } else {
      setTimeLeft(session.duration_minutes * 60);
      toast({ title: "Voting Started!", description: `${session.duration_minutes} minute voting session has begun` });
    }
  };

  const stopVoting = async () => {
    if (!session) return;

    const { error } = await supabase
      .from("voting_sessions")
      .update({
        is_active: false,
        end_time: new Date().toISOString()
      })
      .eq("id", session.id);

    if (!error) {
      setTimeLeft(0);
      toast({ title: "Voting Ended!", description: "Results are now final" });
    }
  };

  const startDevelopment = () => {
    setShowDevelopmentTimer(true);
    setDevelopmentTimeLeft(45 * 60);
    toast({ title: "Development Started!", description: "45-minute development session begins now" });
  };

  const getVoteCount = (projectId: string) => {
    return votes.filter(vote => vote.project_id === projectId).length;
  };

  const getTotalVotes = () => votes.length;

  const getVotePercentage = (projectId: string) => {
    const total = getTotalVotes();
    if (total === 0) return 0;
    return Math.round((getVoteCount(projectId) / total) * 100);
  };

  const getWinningProject = () => {
    if (getTotalVotes() === 0) return null;
    const projectVotes = projects.map(project => ({
      ...project,
      voteCount: getVoteCount(project.id)
    }));
    return projectVotes.reduce((winner, current) => 
      current.voteCount > winner.voteCount ? current : winner
    );
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const winningProject = getWinningProject();
  const isVotingComplete = session && !session.is_active && getTotalVotes() > 0;

  if (showDevelopmentTimer) {
    return (
      <div className="min-h-screen bg-gradient-hero flex items-center justify-center p-4">
        <Card className="w-full max-w-2xl">
          <CardHeader className="text-center">
            <CardTitle className="text-4xl mb-4">🚀 Development in Progress</CardTitle>
            <div className="text-6xl font-bold text-primary mb-4">
              {formatTime(developmentTimeLeft)}
            </div>
            <p className="text-xl text-muted-foreground">
              Building: <span className="text-primary font-semibold">{winningProject?.title}</span>
            </p>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-hero p-4">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-5xl font-bold text-white mb-4">Tech Conference Live Voting</h1>
          <p className="text-xl text-white/80">Presenter Control Panel</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Control Panel */}
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="text-2xl">Voting Control</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {!session?.is_active ? (
                <Button 
                  onClick={startVoting}
                  size="lg"
                  className="w-full h-16 text-xl animate-pulse-glow"
                  disabled={!session}
                >
                  <PlayIcon className="mr-2 h-6 w-6" />
                  Start Voting ({session?.duration_minutes} minutes)
                </Button>
              ) : (
                <div className="space-y-4">
                  <Button 
                    onClick={stopVoting}
                    variant="destructive"
                    size="lg"
                    className="w-full h-16 text-xl"
                  >
                    <Square className="mr-2 h-6 w-6" />
                    Stop Voting
                  </Button>
                  
                  <div className="text-center p-4 bg-primary/10 rounded-lg">
                    <div className="text-3xl font-bold text-primary mb-2">
                      {formatTime(timeLeft)}
                    </div>
                    <p className="text-sm text-muted-foreground">Time Remaining</p>
                  </div>
                </div>
              )}

              {isVotingComplete && (
                <Button 
                  onClick={startDevelopment}
                  size="lg"
                  className="w-full h-16 text-xl bg-success hover:bg-success/90"
                >
                  <TimerIcon className="mr-2 h-6 w-6" />
                  Start Development (45 min)
                </Button>
              )}
            </CardContent>
          </Card>

          {/* QR Code */}
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="text-2xl">Voting QR Code</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col items-center space-y-4">
              {session?.is_active ? (
                <>
                  <div className="p-4 bg-white rounded-lg">
                    <QRCodeCanvas 
                      value={qrUrl}
                      size={200}
                      level="H"
                      includeMargin
                    />
                  </div>
                  <p className="text-center text-lg font-semibold">
                    Scan to Vote!
                  </p>
                  <p className="text-sm text-muted-foreground text-center">
                    {qrUrl}
                  </p>
                </>
              ) : (
                <div className="text-center py-12">
                  <p className="text-lg text-muted-foreground">
                    QR Code will appear when voting starts
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Live Results */}
        <Card className="mt-8 shadow-card">
          <CardHeader>
            <CardTitle className="text-2xl flex items-center gap-2">
              Live Results
              <Badge variant="secondary">{getTotalVotes()} votes</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isVotingComplete && winningProject && (
              <div className="mb-6 p-6 bg-gradient-primary rounded-lg text-white text-center animate-celebration">
                <TrophyIcon className="mx-auto h-12 w-12 mb-4" />
                <h3 className="text-2xl font-bold mb-2">🎉 Winner! 🎉</h3>
                <p className="text-xl">{winningProject.title}</p>
                <p className="text-lg opacity-90">{getVoteCount(winningProject.id)} votes ({getVotePercentage(winningProject.id)}%)</p>
              </div>
            )}

            <div className="space-y-4">
              {projects.map((project) => {
                const voteCount = getVoteCount(project.id);
                const percentage = getVotePercentage(project.id);
                
                return (
                  <div key={project.id} className="space-y-2">
                    <div className="flex justify-between items-center">
                      <h4 className="font-semibold">{project.title}</h4>
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-bold">{voteCount}</span>
                        <Badge variant="outline">{percentage}%</Badge>
                      </div>
                    </div>
                    <Progress value={percentage} className="h-3" />
                    <p className="text-sm text-muted-foreground">{project.description}</p>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AdminPage;