import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MonitorSpeakerIcon, SmartphoneIcon, TestTubeIcon } from "lucide-react";
import { Link } from "react-router-dom";

const Index = () => {
  return (
    <div className="min-h-screen bg-gradient-hero flex items-center justify-center p-4">
      <div className="max-w-4xl mx-auto text-center">
        <div className="mb-12">
          <h1 className="text-6xl font-bold text-white mb-6 animate-fade-in-up">
            Tech Conference Live Voting
          </h1>
          <p className="text-2xl text-white/80 mb-8 animate-fade-in-up" style={{ animationDelay: "0.2s" }}>
            Interactive voting system for live project selection
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="shadow-card hover:shadow-glow transition-all duration-300 animate-fade-in-up" style={{ animationDelay: "0.4s" }}>
            <CardHeader>
              <MonitorSpeakerIcon className="mx-auto h-12 w-12 text-primary mb-4" />
              <CardTitle className="text-xl">Presenter View</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-muted-foreground">
                Control voting sessions, display QR codes, and show live results to your audience.
              </p>
              <Button asChild size="lg" className="w-full">
                <Link to="/admin">Open Admin Panel</Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="shadow-card hover:shadow-glow transition-all duration-300 animate-fade-in-up" style={{ animationDelay: "0.6s" }}>
            <CardHeader>
              <SmartphoneIcon className="mx-auto h-12 w-12 text-primary mb-4" />
              <CardTitle className="text-xl">Attendee View</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-muted-foreground">
                Mobile-friendly voting interface for conference attendees to cast their votes.
              </p>
              <Button asChild variant="outline" size="lg" className="w-full">
                <Link to="/vote">View Voting Page</Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="shadow-card hover:shadow-glow transition-all duration-300 animate-fade-in-up" style={{ animationDelay: "0.8s" }}>
            <CardHeader>
              <TestTubeIcon className="mx-auto h-12 w-12 text-primary mb-4" />
              <CardTitle className="text-xl">Demo Mode</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-muted-foreground">
                Test the system with simulated votes for dry runs and demonstrations.
              </p>
              <Button asChild variant="secondary" size="lg" className="w-full">
                <Link to="/demo">Try Demo Mode</Link>
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="mt-12 text-center">
          <p className="text-white/60 text-lg">
            Built for seamless conference experiences with real-time voting and beautiful visualizations
          </p>
        </div>
      </div>
    </div>
  );
};

export default Index;
